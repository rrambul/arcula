import type { Prisma } from "@arcula/database";
import { toUtcMonth } from "@arcula/shared-utils";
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

/** Prisma filter: only the transactions an investment, a movement or a goal deposit wrote. */
export const LINKED_TRANSACTION_WHERE = {
  OR: [
    { investmentId: { not: null } },
    { investmentMovementId: { not: null } },
    { fundContributionId: { not: null } },
  ],
} as const satisfies Prisma.TransactionWhereInput;

/** True when an investment, a movement or a goal deposit wrote this transaction. */
export function isLinkedTransaction(t: LinkFields): boolean {
  return !!(t.investmentId || t.investmentMovementId || t.fundContributionId);
}

/** The part of the Prisma client the sums below read. */
export type LedgerReader = Pick<PrismaService, "investment" | "investmentMovement" | "fund">;

/** A date window, both ends included. */
export interface DateRange {
  start: Date;
  end: Date;
}

/** A sum for one UTC calendar month (`YYYY-MM`, the way `toUtcMonth` reads a date-only value). */
export interface MonthAmount {
  month: string;
  amount: number;
}

// The rows each sum reads, so the one-range and the per-month forms never drift
// apart: new positions, aportes and goal rows (opening amounts and deposits).
const positionRows = (userId: string) =>
  ({ userId, isPlanned: false, parentId: null }) satisfies Prisma.InvestmentWhereInput;
const aporteRows = (userId: string) =>
  ({ userId, type: "APORTE", isPlanned: false }) satisfies Prisma.InvestmentMovementWhereInput;
const goalRows = (userId: string) => ({ userId, isPlanned: false }) satisfies Prisma.FundWhereInput;

/** Prisma filter: a date inside any of the ranges. */
const inAnyRange = (ranges: readonly DateRange[]) => ({
  OR: ranges.map(({ start, end }) => ({ date: { gte: start, lte: end } })),
});

/** Folds per-day sums into per-month ones. */
function byUtcMonth(rows: ReadonlyArray<{ date: Date; _sum: { amount: unknown } }>): MonthAmount[] {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const month = toUtcMonth(row.date);
    totals.set(month, (totals.get(month) ?? 0) + Number(row._sum.amount ?? 0));
  }
  return Array.from(totals, ([month, amount]) => ({ month, amount }));
}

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
      where: { ...positionRows(userId), date: { gte: start, lte: end } },
      _sum: { amount: true },
    }),
    db.investmentMovement.aggregate({
      where: { ...aporteRows(userId), date: { gte: start, lte: end } },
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
    where: { ...goalRows(userId), date: { gte: start, lte: end } },
    _sum: { amount: true },
  });
  return Number(deposits._sum.amount ?? 0);
}

/**
 * `sumInvestedInRange` for several months in two queries, however many months
 * there are: each table is read once over the months' ranges and the rows are
 * bucketed by UTC month, the way `getMonthRange` builds each range. A month
 * with nothing invested has no entry.
 */
export async function sumInvestedByUtcMonth(
  db: LedgerReader,
  userId: string,
  ranges: readonly DateRange[],
): Promise<MonthAmount[]> {
  if (ranges.length === 0) return [];
  const [positions, movements] = await Promise.all([
    db.investment.groupBy({
      by: ["date"],
      where: { ...positionRows(userId), ...inAnyRange(ranges) },
      _sum: { amount: true },
    }),
    db.investmentMovement.groupBy({
      by: ["date"],
      where: { ...aporteRows(userId), ...inAnyRange(ranges) },
      _sum: { amount: true },
    }),
  ]);
  return byUtcMonth([...positions, ...movements]);
}

/** `sumGoalDepositsInRange` for several months in one query, bucketed like `sumInvestedByUtcMonth`. */
export async function sumGoalDepositsByUtcMonth(
  db: LedgerReader,
  userId: string,
  ranges: readonly DateRange[],
): Promise<MonthAmount[]> {
  if (ranges.length === 0) return [];
  const deposits = await db.fund.groupBy({
    by: ["date"],
    where: { ...goalRows(userId), ...inAnyRange(ranges) },
    _sum: { amount: true },
  });
  return byUtcMonth(deposits);
}
