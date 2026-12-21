/**
 * "Ainda posso gastar" — the month's spending allowance, computed pay-yourself-first.
 *
 * Every other number in the app answers "what will be left over"
 * (income − expenses), which makes the monthly aporte the residual: each
 * purchase quietly competes with it and the outcome is only known at month end.
 * This inverts the arithmetic. The aporte, the fixed costs and the goal deposits
 * are claimed off the top, and what remains is a budget that burns down as you
 * spend — so the investment has already won the argument before the month starts.
 *
 *   allowance      = income − fixed − investmentReserved − goalReserved − margin
 *   stillAvailable = allowance − variableSpent
 *
 * The four reservations and the variable spend are mutually exclusive buckets,
 * so nothing is subtracted twice. Investing and goal deposits are read from the
 * investments and the goals themselves, never from the transactions they write;
 * every other expense lands in exactly one bucket, except money spent from a
 * goal (`fundId`), which the goal already paid for.
 *
 * An INVESTMENTS budget may define its floor as a share of the month's income
 * ("20% da renda") — resolved by `resolveBudgetTarget` once the income is
 * known — and carry a stretch target ("meta estendida"). The stretch is never
 * claimed off the top: it's reported as progress (`stretchInvested`) and as
 * how much of it today's slack could absorb (`stretchAffordable`).
 */
export interface AllowanceGoal {
  fundId: string;
  name: string;
  target: number;
  /** Accumulated so far: the goal's own amount plus its non-planned contributions. */
  current: number;
  /** `YYYY-MM-DD`. */
  deadline: string;
  /** Whole months from the viewed month to the deadline, inclusive; 0 once past. */
  monthsRemaining: number;
  /** (target − current) / monthsRemaining, or the whole shortfall when out of time. */
  requiredMonthly: number;
}

export interface MonthlyAllowanceResult {
  month: string;
  safetyMarginPct: number;

  expectedIncome: number;

  /** Parcelas falling in the month. */
  installmentCommitted: number;
  /** Recurring bills falling in the month. */
  recurringCommitted: number;
  /** installmentCommitted + recurringCommitted. */
  fixedCommitted: number;

  /** Aporte mínimo: the resolved monthly target of every INVESTMENTS budget. */
  investmentFloor: number;
  /** Actually invested this month (new positions + aportes). */
  invested: number;
  /** max(floor, invested) — over-investing is real money gone, not slack. */
  investmentReserved: number;

  /** The resolved monthly target of every FUND_DEPOSITS budget. */
  goalTarget: number;
  /** Money actually moved into goals this month: opening amounts plus deposits, planned left out. */
  goalDeposited: number;
  /** max(target, deposited). */
  goalReserved: number;

  safetyMargin: number;

  /** The variable-spending budget for the month, after every reservation. */
  allowance: number;
  /** Discretionary spend so far: expenses that are none of the buckets above. */
  variableSpent: number;
  /** The slice of variableSpent put on a credit card. */
  variableOnCard: number;
  /** The slice of variableOnCard not yet marked paid — money that hasn't left the account. */
  variableOnCardUnpaid: number;
  /** allowance − variableSpent. The headline number. */
  stillAvailable: number;
  /** variableSpent / allowance as a percentage, or null when there is no allowance. */
  spentPct: number | null;
  /** Days left in the month, counting today; 0 for past months, all of it for future ones. */
  daysRemaining: number;
  /** stillAvailable / daysRemaining, or null when the month is over. */
  dailyPace: number | null;

  /** investmentReserved + goalReserved — everything claimed for the future. */
  reservedForFuture: number;
  /** What the goals with a deadline need per month to land on time. */
  goalsRequiredMonthly: number;
  /** reservedForFuture − goalsRequiredMonthly. Negative means the floor is too low. */
  goalsCoverage: number;
  goals: AllowanceGoal[];

  /** Sum of `incomePct` across INVESTMENTS budgets that use a share of income; null when none does. */
  investmentIncomePct: number | null;
  /** Sum of `stretchTarget` across INVESTMENTS budgets. 0 when none is set. */
  stretchTarget: number;
  /** max(0, invested − investmentFloor): progress toward the stretch. */
  stretchInvested: number;
  /** min(max(0, stretchTarget − stretchInvested), max(0, stillAvailable)): how much of the stretch fits in today's slack. */
  stretchAffordable: number;
}
