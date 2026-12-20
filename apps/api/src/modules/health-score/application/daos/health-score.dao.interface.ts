/**
 * A DAO: the health score reads the month through the summary module and adds
 * the goal deposits back, which no single repository owns.
 */
export interface IHealthScoreDao {
  /** Money put into goals in the range: opening amounts plus deposits, planned rows left out. */
  sumGoalDeposits(userId: string, range: { start: Date; end: Date }): Promise<number>;
}

export const HEALTH_SCORE_DAO = Symbol("IHealthScoreDao");
