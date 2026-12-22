import type { TransactionStatus, TransactionType } from "@arcula/database";

/** One transaction as the trend tallies it. Decimals already numbers. */
export interface TrendTransactionRow {
  /** Date-only, at UTC midnight: bucket it by month with `toUtcMonth`. */
  date: Date;
  amount: number;
  type: TransactionType;
  status: TransactionStatus;
}

/** A transaction an investment, an aporte, a resgate or a goal deposit wrote. Decimals already numbers. */
export interface TrendLinkedRow {
  /** Date-only, at UTC midnight: bucket it by month with `toUtcMonth`. */
  date: Date;
  amount: number;
  type: TransactionType;
}

/** A position started, or an aporte made, in the range. Decimals already numbers. */
export interface TrendInvestmentRow {
  /** Date-only, at UTC midnight: bucket it by month with `toUtcMonth`. */
  date: Date;
  amount: number;
  isPlanned: boolean;
}

/**
 * A DAO: each month of the trend sets income and expenses beside the money
 * invested, which no single repository owns. The use case reads the whole
 * trend window once per method and buckets the rows by month itself.
 */
export interface ITrendSummaryDao {
  /**
   * Income and expenses in the range, leaving out the transactions an
   * investment, an aporte, a resgate or a goal deposit wrote: the investments
   * are their own series, and the chart sets them side by side.
   */
  listUnlinkedTransactions(
    userId: string,
    range: { start: Date; end: Date },
  ): Promise<TrendTransactionRow[]>;
  /**
   * Only the transactions an investment, an aporte, a resgate or a goal
   * deposit wrote: the money they moved out of (or back into) the account,
   * which the monthly summary's balance counts and the trend's income and
   * expenses leave out.
   */
  listLinkedTransactions(
    userId: string,
    range: { start: Date; end: Date },
  ): Promise<TrendLinkedRow[]>;
  /**
   * Every investment row dated in the range, planned ones flagged. Child
   * positions (contributions) are included, unlike the monthly summary's
   * invested total, which counts parent positions only.
   */
  listInvestmentsStarted(
    userId: string,
    range: { start: Date; end: Date },
  ): Promise<TrendInvestmentRow[]>;
  /** Aportes made in the range, planned ones flagged. */
  listAportes(userId: string, range: { start: Date; end: Date }): Promise<TrendInvestmentRow[]>;
}

export const TREND_SUMMARY_DAO = Symbol("ITrendSummaryDao");
