import type { BudgetGroupSource, TransactionStatus, TransactionType } from "@arcula/database";

/** A date window, both ends included. */
export interface DateRange {
  start: Date;
  end: Date;
}

/** A sum for one UTC calendar month (`YYYY-MM`). */
export interface MonthAmount {
  month: string;
  amount: number;
}

/** An INVESTMENTS or FUND_DEPOSITS budget, as the allowance resolves its floor. Decimals already numbers. */
export interface AllowanceBudgetGroupRow {
  id: string;
  monthlyTarget: number;
  incomePct: number | null;
  stretchTarget: number | null;
  sourceType: BudgetGroupSource;
}

/** A parent goal with a target and a deadline, with its contributions. Decimals already numbers. */
export interface AllowanceGoalRow {
  id: string;
  name: string;
  amount: number;
  targetAmount: number;
  deadline: Date;
  contributions: Array<{ amount: number; isPlanned: boolean }>;
}

/** A per-month target override. */
export interface MonthlyTargetOverrideRow {
  budgetGroupId: string;
  /** YYYY-MM */
  month: string;
  amount: number;
}

/** One of the month's transactions, with the links that put it in a bucket. Decimals already numbers. */
export interface AllowanceTransactionRow {
  /** Date-only (UTC midnight): `toUtcMonth` names its month. */
  date: Date;
  type: TransactionType;
  amount: number;
  status: TransactionStatus;
  installmentPurchaseId: string | null;
  recurringGroupId: string | null;
  fundId: string | null;
  creditCardId: string | null;
}

/**
 * A DAO: the allowance claims budgets, goals, investments and the month's
 * transactions off one income figure, which no single repository owns.
 */
export interface IMonthlyAllowanceDao {
  /** The budgets that reserve money off the top: INVESTMENTS and FUND_DEPOSITS. */
  listReservingBudgetGroups(userId: string): Promise<AllowanceBudgetGroupRow[]>;
  /** Parent goals with both a target and a deadline, each with its contributions. */
  listGoalsWithDeadline(userId: string): Promise<AllowanceGoalRow[]>;
  /** The target overrides for the given months, in one query. */
  listMonthlyTargetOverrides(userId: string, months: string[]): Promise<MonthlyTargetOverrideRow[]>;
  /**
   * The ranges' transactions, leaving out the one an investment, an aporte, a
   * resgate or a goal deposit wrote, income or expense: the money out is
   * claimed through `sumInvestedByMonth` and `sumGoalDepositsByMonth`, which
   * read the investments and the goals themselves, and money back from a
   * resgate is not income to size a share-of-income budget or the safety
   * margin by. One query for every range.
   */
  listUnlinkedTransactions(
    userId: string,
    ranges: readonly DateRange[],
  ): Promise<AllowanceTransactionRow[]>;
  /** Money invested per UTC month of the ranges: new positions plus aportes, planned rows left out. */
  sumInvestedByMonth(userId: string, ranges: readonly DateRange[]): Promise<MonthAmount[]>;
  /** Money put into goals per UTC month of the ranges: opening amounts plus deposits, planned rows left out. */
  sumGoalDepositsByMonth(userId: string, ranges: readonly DateRange[]): Promise<MonthAmount[]>;
}

export const MONTHLY_ALLOWANCE_DAO = Symbol("IMonthlyAllowanceDao");
