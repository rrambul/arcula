import { Injectable } from "@nestjs/common";
import type { Prisma } from "@arcula/database";
import { MovementType } from "@arcula/shared-types";
import { SYSTEM_CATEGORY_NAMES, type SystemCategoryKind } from "@arcula/shared-utils";
import { normalizeLocale } from "../i18n/locale";

/**
 * The money an investment, an aporte or a cofrinho deposit moves out of the
 * account, written into the month as one linked transaction — the same way a
 * parcela stands for its installment purchase. Before this, investing and
 * saving never touched the balance, so the user had to type the same money
 * twice to see it leave.
 *
 * Every method takes the Prisma client of the surrounding `$transaction`, so
 * the owning row and its transaction land together or not at all. The link is
 * a Cascade FK on the transaction; deleting the owner deletes its transaction
 * without anyone here having to remember to.
 */

/** Any client that can run the handful of queries this service needs. */
export type LedgerClient = Prisma.TransactionClient;

interface SystemCategoryDef {
  type: "EXPENSE" | "RECEIVABLE";
  names: { "pt-BR": string; en: string };
  icon: string;
  color: string;
}

/**
 * The categories the linked transactions are filed under, created for the user
 * the first time they are needed. They stay assignable to a budget, and their
 * icon and color stay editable, but their name and type are fixed (the
 * categories module keeps them): they are found again by any of their
 * localized names, so a renamed one would be lost and a new one created next
 * to it. The names live in shared-utils so the apps can mark them.
 */
const SYSTEM_CATEGORIES: Record<SystemCategoryKind, SystemCategoryDef> = {
  INVESTMENTS: { ...SYSTEM_CATEGORY_NAMES.INVESTMENTS, icon: "📈", color: "#8b5cf6" },
  INVESTMENT_WITHDRAWALS: {
    ...SYSTEM_CATEGORY_NAMES.INVESTMENT_WITHDRAWALS,
    icon: "🏦",
    color: "#8b5cf6",
  },
  FUND_DEPOSITS: { ...SYSTEM_CATEGORY_NAMES.FUND_DEPOSITS, icon: "🐷", color: "#f59e0b" },
};

export interface RecordInvestmentInput {
  userId: string;
  investmentId: string;
  name: string;
  amount: number;
  date: Date;
  isPlanned: boolean;
  locale?: string;
}

export interface RecordMovementInput {
  userId: string;
  movementId: string;
  investmentName: string;
  type: MovementType;
  amount: number;
  date: Date;
  isPlanned: boolean;
  locale?: string;
}

export interface RecordFundDepositInput {
  userId: string;
  /** The Fund row holding the money: the goal itself for its opening amount, the child row for a contribution. */
  fundRowId: string;
  name: string;
  amount: number;
  date: Date;
  isPlanned: boolean;
  locale?: string;
}

/** A movement moves cash only when it is an aporte (out) or a resgate (back in). */
export function movementCashDirection(type: MovementType): "EXPENSE" | "RECEIVABLE" | null {
  switch (type) {
    case MovementType.APORTE:
      return "EXPENSE";
    case MovementType.RESGATE:
      return "RECEIVABLE";
    case MovementType.PROVENTO:
    case MovementType.MARCACAO:
      return null;
  }
}

/** PAID/RECEIVED once the money moved; PLANNED while the user is only considering it. */
function statusFor(direction: "EXPENSE" | "RECEIVABLE", isPlanned: boolean) {
  if (isPlanned) return "PLANNED" as const;
  return direction === "EXPENSE" ? ("PAID" as const) : ("RECEIVED" as const);
}

@Injectable()
export class LinkedTransactionsService {
  async recordInvestment(db: LedgerClient, input: RecordInvestmentInput): Promise<void> {
    const categoryId = await this.ensureCategory(db, input.userId, "INVESTMENTS", input.locale);
    await db.transaction.create({
      data: {
        userId: input.userId,
        categoryId,
        investmentId: input.investmentId,
        title: input.name,
        amount: input.amount,
        date: input.date,
        type: "EXPENSE",
        status: statusFor("EXPENSE", input.isPlanned),
      },
    });
  }

  /**
   * Keeps the investment's transaction in step with the row it stands for.
   * A no-op for investments created before the link existed.
   */
  async syncInvestment(
    db: LedgerClient,
    input: Omit<RecordInvestmentInput, "locale">,
  ): Promise<void> {
    await db.transaction.updateMany({
      where: { investmentId: input.investmentId, userId: input.userId },
      data: {
        title: input.name,
        amount: input.amount,
        date: input.date,
        status: statusFor("EXPENSE", input.isPlanned),
      },
    });
  }

  async recordMovement(db: LedgerClient, input: RecordMovementInput): Promise<void> {
    const direction = movementCashDirection(input.type);
    if (!direction) return;
    const categoryId = await this.ensureCategory(
      db,
      input.userId,
      direction === "EXPENSE" ? "INVESTMENTS" : "INVESTMENT_WITHDRAWALS",
      input.locale,
    );
    await db.transaction.create({
      data: {
        userId: input.userId,
        categoryId,
        investmentMovementId: input.movementId,
        title: input.investmentName,
        amount: input.amount,
        date: input.date,
        type: direction,
        status: statusFor(direction, input.isPlanned),
      },
    });
  }

  /**
   * Re-derives the movement's transaction from its final state: a movement that
   * stopped moving cash (edited into a provento or a marcação) loses its
   * transaction, one that changed direction is re-filed under the matching
   * category, and one that just started moving cash (`typeChanged`) gains one.
   * A cash movement with no transaction and an unchanged type predates the
   * link; it is left alone so an edit never rewrites an old month's balance.
   */
  async syncMovement(
    db: LedgerClient,
    input: RecordMovementInput,
    options: { typeChanged: boolean },
  ): Promise<void> {
    const direction = movementCashDirection(input.type);
    const existing = await db.transaction.findFirst({
      where: { investmentMovementId: input.movementId, userId: input.userId },
      select: { id: true, type: true },
    });

    if (!direction) {
      if (existing) await db.transaction.delete({ where: { id: existing.id } });
      return;
    }
    if (!existing) {
      if (options.typeChanged) await this.recordMovement(db, input);
      return;
    }

    const categoryId =
      existing.type === direction
        ? undefined
        : await this.ensureCategory(
            db,
            input.userId,
            direction === "EXPENSE" ? "INVESTMENTS" : "INVESTMENT_WITHDRAWALS",
            input.locale,
          );
    await db.transaction.update({
      where: { id: existing.id },
      data: {
        ...(categoryId ? { categoryId } : {}),
        title: input.investmentName,
        amount: input.amount,
        date: input.date,
        type: direction,
        status: statusFor(direction, input.isPlanned),
      },
    });
  }

  /** Every movement's transaction carries the investment's name, so a rename re-titles them all. */
  async retitleInvestment(
    db: LedgerClient,
    userId: string,
    investmentId: string,
    name: string,
  ): Promise<void> {
    await db.transaction.updateMany({
      where: { userId, investmentMovement: { investmentId } },
      data: { title: name },
    });
  }

  /**
   * A goal may open at R$ 0 (nothing saved yet): no money moved, so nothing is
   * written into the month. Contributions are always positive (the validator).
   */
  async recordFundDeposit(db: LedgerClient, input: RecordFundDepositInput): Promise<void> {
    if (input.amount === 0) return;
    const categoryId = await this.ensureCategory(db, input.userId, "FUND_DEPOSITS", input.locale);
    await db.transaction.create({
      data: {
        userId: input.userId,
        categoryId,
        fundContributionId: input.fundRowId,
        title: input.name,
        amount: input.amount,
        date: input.date,
        type: "EXPENSE",
        status: statusFor("EXPENSE", input.isPlanned),
      },
    });
  }

  /**
   * A no-op for deposits with no linked row: those made before the link
   * existed, and a goal that opened at R$ 0 (raising its opening amount later
   * creates none, the same as for an old deposit, so an edit never adds a row
   * to a past month). An opening amount edited down to R$ 0 moved no money, so
   * its row is deleted rather than kept as a R$ 0,00 expense.
   */
  async syncFundDeposit(
    db: LedgerClient,
    input: Omit<RecordFundDepositInput, "locale">,
  ): Promise<void> {
    if (input.amount === 0) {
      await db.transaction.deleteMany({
        where: { fundContributionId: input.fundRowId, userId: input.userId },
      });
      return;
    }
    await db.transaction.updateMany({
      where: { fundContributionId: input.fundRowId, userId: input.userId },
      data: {
        title: input.name,
        amount: input.amount,
        date: input.date,
        status: statusFor("EXPENSE", input.isPlanned),
      },
    });
  }

  /** Every deposit into a goal carries the goal's name, so a rename re-titles them all. */
  async retitleFundDeposits(
    db: LedgerClient,
    userId: string,
    fundId: string,
    name: string,
  ): Promise<void> {
    await db.transaction.updateMany({
      where: { userId, fundContribution: { parentId: fundId } },
      data: { title: name },
    });
  }

  private async ensureCategory(
    db: LedgerClient,
    userId: string,
    kind: SystemCategoryKind,
    locale: string | undefined,
  ): Promise<string> {
    const def = SYSTEM_CATEGORIES[kind];
    const names = Object.values(def.names);
    const existing = await db.category.findFirst({
      where: {
        userId,
        type: def.type,
        OR: names.map((name) => ({ name: { equals: name, mode: "insensitive" as const } })),
      },
      select: { id: true },
      orderBy: { createdAt: "asc" },
    });
    if (existing) return existing.id;

    const created = await db.category.create({
      data: {
        userId,
        type: def.type,
        name: def.names[normalizeLocale(locale)],
        icon: def.icon,
        color: def.color,
      },
      select: { id: true },
    });
    return created.id;
  }
}
