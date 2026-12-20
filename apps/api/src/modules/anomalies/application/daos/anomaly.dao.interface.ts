/** One of the month's expenses, with the category it is filed under. Decimals already numbers. */
export interface AnomalyMonthExpenseRow {
  id: string;
  title: string;
  amount: number;
  categoryId: string;
  categoryName: string;
}

/** An expense from the prior window: only what the per-category average needs. Decimals already numbers. */
export interface AnomalyHistoryExpenseRow {
  amount: number;
  categoryId: string;
}

/**
 * A DAO: anomaly detection reads the month's expenses next to the prior
 * window's, shaped for the duplicate and high-amount scans.
 */
export interface IAnomalyDao {
  /** The user's EXPENSE transactions dated in the range, both bounds inclusive. */
  listMonthExpenses(
    userId: string,
    range: { start: Date; end: Date },
  ): Promise<AnomalyMonthExpenseRow[]>;
  /**
   * The user's EXPENSE transactions dated from `start` (inclusive) up to
   * `before` (exclusive): the history stops exactly where the month starts,
   * so a month never averages against itself.
   */
  listPriorExpenses(
    userId: string,
    window: { start: Date; before: Date },
  ): Promise<AnomalyHistoryExpenseRow[]>;
}

export const ANOMALY_DAO = Symbol("IAnomalyDao");
