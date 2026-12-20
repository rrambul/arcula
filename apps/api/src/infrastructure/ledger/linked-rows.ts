import type { Prisma } from "@arcula/database";
import type { PrismaService } from "../prisma/prisma.service";

/**
 * Reading the ledger without counting money twice.
 *
 * A new investment, an aporte (expense), a resgate (income), a goal's opening
 * amount and each goal deposit write one linked transaction into the month
 * (see `LinkedTransactionsService`). Any number that already reads the
 * investments or the goals themselves must leave those transactions out, both
 * types, or it counts the same money twice.
 *
 * `Transaction.fundId` is not a link: it marks money spent *from* a goal.
 */

/** The fields that tie a transaction to the record that wrote it. */
export interface LinkFields {
  investmentId?: string | null;
  investmentMovementId?: string | null;
  fundContributionId?: string | null;
}

/** Prisma filter: only the transactions no investment, movement or goal deposit wrote. */
export const UNLINKED_TRANSACTION_WHERE = {
  investmentId: null,
  investmentMovementId: null,
  fundContributionId: null,
} as const satisfies Prisma.TransactionWhereInput;

/** True when an investment, a movement or a goal deposit wrote this transaction. */
export function isLinkedTransaction(t: LinkFields): boolean {
  return !!(t.investmentId || t.investmentMovementId || t.fundContributionId);
}

/** The part of the Prisma client the sums below read. */
export type LedgerReader = Pick<PrismaService, "investment" | "investmentMovement" | "fund">;

/**
 * Money actually invested in a date range: the opening amount of positions
 * started in it plus the aportes made in it. Planned rows are left out — they
 * are intentions, not money that left the account.
 */
export async function sumInvestedInRange(
  db: LedgerReader,
  userId: string,
  start: Date,
  end: Date,
): Promise<number> {
  const [positions, aportes] = await Promise.all([
    db.investment.aggregate({
      where: { userId, isPlanned: false, parentId: null, date: { gte: start, lte: end } },
      _sum: { amount: true },
    }),
    db.investmentMovement.aggregate({
      where: { userId, type: "APORTE", isPlanned: false, date: { gte: start, lte: end } },
      _sum: { amount: true },
    }),
  ]);
  return Number(positions._sum.amount ?? 0) + Number(aportes._sum.amount ?? 0);
}

/**
 * Money actually put into goals in a date range: the opening amount of goals
 * started in it plus the deposits made in it — the same rows that write a goal's
 * linked transactions. Planned rows are left out, as for investments.
 */
export async function sumGoalDepositsInRange(
  db: LedgerReader,
  userId: string,
  start: Date,
  end: Date,
): Promise<number> {
  const deposits = await db.fund.aggregate({
    where: { userId, isPlanned: false, date: { gte: start, lte: end } },
    _sum: { amount: true },
  });
  return Number(deposits._sum.amount ?? 0);
}
