/**
 * The figures behind the goals summary for one month, as the database sums
 * them: not rounded, and 0 where nothing matched.
 */
export interface FundMonthTotals {
  /** Every goal's saved amount; contributions are not counted twice. */
  totalActive: number;
  /** Planned contributions dated in the month. */
  totalPlanned: number;
  /** Every planned contribution, whatever its date. */
  totalAllPlanned: number;
  /** Money spent from goals in the month (transactions with a fundId). */
  totalSpent: number;
  activeCount: number;
  plannedCount: number;
  allPlannedCount: number;
}

/**
 * A DAO: the summary aggregates over goals and transactions at once,
 * which no single repository owns.
 */
export interface IFundSummaryDao {
  getMonthTotals(userId: string, range: { start: Date; end: Date }): Promise<FundMonthTotals>;
}

export const FUND_SUMMARY_DAO = Symbol("IFundSummaryDao");
