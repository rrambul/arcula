import type { BudgetGroupSource, TransactionStatus, TransactionType } from "@arcula/database";

/** One of the month's transactions, with the category it is filed under. Decimals already numbers. */
export interface SummaryTransactionRow {
  amount: number;
  type: TransactionType;
  status: TransactionStatus;
  categoryId: string;
  categoryName: string;
  categoryColor: string | null;
}

/** A budget group with the categories assigned to it. Decimals already numbers. */
export interface SummaryBudgetGroupRow {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  monthlyTarget: number;
  incomePct: number | null;
  sourceType: BudgetGroupSource;
  categoryIds: string[];
}

/** An amount attributed to one budget group. */
export interface BudgetGroupAmount {
  budgetGroupId: string;
  amount: number;
}

/** Money invested in a range, in all and per budget group. */
export interface InvestedInRange {
  total: number;
  byBudgetGroup: BudgetGroupAmount[];
}

/**
 * A DAO: the monthly summary tallies transactions, investments, goals and
 * budget targets at once, which no single repository owns.
 */
export interface IMonthlySummaryDao {
  /**
   * Every transaction dated in the range, the ones an investment or a goal
   * deposit wrote included: they are real money out of the month.
   */
  listTransactions(
    userId: string,
    range: { start: Date; end: Date },
  ): Promise<SummaryTransactionRow[]>;
  /**
   * Money invested in the range: new positions plus aportes, planned rows left
   * out. `total` counts every position; `byBudgetGroup` splits the same money
   * by the budget group of the position it went into (positions with no group
   * are in `total` only). A budget is reached by money that moved, not by an
   * investment the user is only considering.
   */
  sumInvested(userId: string, range: { start: Date; end: Date }): Promise<InvestedInRange>;
  /** The user's budget groups in display order. */
  listBudgetGroups(userId: string): Promise<SummaryBudgetGroupRow[]>;
  /**
   * Per budget group, the deposits made in the range into the goals assigned
   * to it, planned rows left out. Goals with no group are left out.
   */
  sumGoalDepositsByBudgetGroup(
    userId: string,
    range: { start: Date; end: Date },
  ): Promise<BudgetGroupAmount[]>;
  /** The month's per-group target overrides. */
  listMonthlyTargetOverrides(userId: string, month: string): Promise<BudgetGroupAmount[]>;
}

export const MONTHLY_SUMMARY_DAO = Symbol("IMonthlySummaryDao");
