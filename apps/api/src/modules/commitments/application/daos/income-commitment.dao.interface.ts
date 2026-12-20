import type { TransactionType } from "@arcula/database";

/** One of a month's transactions, with the links that make it a commitment. Decimals already numbers. */
export interface CommitmentTransactionRow {
  /** Date-only, at UTC midnight: bucket it by month with `toUtcMonth`. */
  date: Date;
  type: TransactionType;
  amount: number;
  installmentPurchaseId: string | null;
  recurringGroupId: string | null;
}

/** One purchase's parcelas inside the horizon, grouped. Decimals already numbers. */
export interface InstallmentBreakdownRow {
  installmentPurchaseId: string;
  /** The purchase's title, null when the purchase could not be resolved. */
  title: string | null;
  /** Number of parcelas falling inside the horizon. */
  count: number;
  /** Sum of those parcelas across the horizon, unrounded. */
  total: number;
}

/**
 * A DAO: the income commitment reads the horizon's transactions (bucketing
 * them by month itself) and groups the horizon's parcelas by purchase, which
 * no single repository owns.
 */
export interface IIncomeCommitmentDao {
  /** Every transaction dated in the range, income and expense alike. */
  listTransactions(
    userId: string,
    range: { start: Date; end: Date },
  ): Promise<CommitmentTransactionRow[]>;
  /**
   * The range's EXPENSE parcelas grouped by purchase, each with the purchase's
   * title, in the order the database returned the groups.
   */
  listInstallmentBreakdown(
    userId: string,
    range: { start: Date; end: Date },
  ): Promise<InstallmentBreakdownRow[]>;
}

export const INCOME_COMMITMENT_DAO = Symbol("IIncomeCommitmentDao");
