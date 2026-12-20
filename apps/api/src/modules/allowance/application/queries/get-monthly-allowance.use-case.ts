import { Inject, Injectable } from "@nestjs/common";
import { getMonthRange, parseMonthString, resolveBudgetTarget, round2 } from "@arcula/shared-utils";
import {
  MONTHLY_ALLOWANCE_DAO,
  type AllowanceBudgetGroupRow,
  type AllowanceGoalRow,
  type AllowanceTransactionRow,
  type IMonthlyAllowanceDao,
} from "../daos/monthly-allowance.dao.interface";

/** What one month's reads bring back, before any math. */
interface MonthReads {
  transactions: AllowanceTransactionRow[];
  invested: number;
  goalDeposited: number;
}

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

@Injectable()
export class GetMonthlyAllowanceUseCase {
  constructor(
    @Inject(MONTHLY_ALLOWANCE_DAO)
    private readonly dao: IMonthlyAllowanceDao,
  ) {}

  async execute(
    userId: string,
    month: string,
    safetyMarginPct = 0,
  ): Promise<MonthlyAllowanceResult> {
    const [result] = await this.executeMany(userId, [month], safetyMarginPct);
    if (!result) throw new Error(`No allowance was computed for ${month}`);
    return result;
  }

  /**
   * Several months at once. The wishlist asks "does this fit?" for every month
   * it lists, which is a dozen months for a real list — one request per month
   * would fan out into a dozen round trips, each redoing the same two lookups.
   * Budgets and goals don't vary by month, and the per-month target overrides
   * come back in a single query, so only the three genuinely month-scoped
   * queries repeat.
   *
   * Transactions stay a per-month range query on purpose: `getMonthRange` works
   * in UTC while `toMonthString` is local, so bucketing one wide result set by
   * month in memory would put month-boundary rows in the wrong month.
   */
  async executeMany(
    userId: string,
    months: string[],
    safetyMarginPct = 0,
  ): Promise<MonthlyAllowanceResult[]> {
    if (months.length === 0) return [];

    // The month-scoped reads don't depend on the budgets, goals or overrides,
    // so every query starts at once: one round trip instead of two.
    const [[budgetGroups, goalFunds, targetOverrides], monthReads] = await Promise.all([
      Promise.all([
        this.dao.listReservingBudgetGroups(userId),
        this.dao.listGoalsWithDeadline(userId),
        this.dao.listMonthlyTargetOverrides(userId, months),
      ]),
      Promise.all(
        months.map((month) => this.readMonth(userId, month).then((reads) => ({ month, reads }))),
      ),
    ]);

    const overridesByMonth = new Map<string, Map<string, number>>();
    for (const o of targetOverrides) {
      let forMonth = overridesByMonth.get(o.month);
      if (!forMonth) {
        forMonth = new Map();
        overridesByMonth.set(o.month, forMonth);
      }
      forMonth.set(o.budgetGroupId, o.amount);
    }

    return monthReads.map(({ month, reads }) =>
      this.forMonth(month, safetyMarginPct, reads, {
        budgetGroups,
        goalFunds,
        overrides: overridesByMonth.get(month) ?? new Map<string, number>(),
      }),
    );
  }

  private async readMonth(userId: string, month: string): Promise<MonthReads> {
    const { year, month: m } = parseMonthString(month);
    const range = getMonthRange(year, m);

    // The transaction an investment, an aporte, a resgate or a goal deposit
    // writes into the month is left out, income or expense: the money out is
    // claimed below through `invested` and `goalDeposited`, which read the
    // investments and the goals themselves, and money back from a resgate is
    // not income to size a share-of-income budget or the safety margin by.
    const [transactions, invested, goalDeposited] = await Promise.all([
      this.dao.listUnlinkedTransactions(userId, range),
      this.dao.sumInvested(userId, range),
      this.dao.sumGoalDeposits(userId, range),
    ]);
    return { transactions, invested, goalDeposited };
  }

  private forMonth(
    month: string,
    safetyMarginPct: number,
    { transactions, invested, goalDeposited }: MonthReads,
    shared: {
      budgetGroups: AllowanceBudgetGroupRow[];
      goalFunds: AllowanceGoalRow[];
      overrides: Map<string, number>;
    },
  ): MonthlyAllowanceResult {
    const { year, month: m } = parseMonthString(month);

    // Income and the three expense buckets left. An expense with a `fundId` is
    // money spent *from* a goal: it was set aside when it went into the goal, so
    // it is neither a new deposit nor a charge on this month's income.
    let expectedIncome = 0;
    let installmentCommitted = 0;
    let recurringCommitted = 0;
    let variableSpent = 0;
    let variableOnCard = 0;
    let variableOnCardUnpaid = 0;

    for (const t of transactions) {
      const amount = t.amount;
      if (t.type === "RECEIVABLE") {
        expectedIncome += amount;
      } else if (t.fundId) {
        continue;
      } else if (t.installmentPurchaseId) {
        installmentCommitted += amount;
      } else if (t.recurringGroupId) {
        recurringCommitted += amount;
      } else {
        variableSpent += amount;
        if (t.creditCardId) {
          variableOnCard += amount;
          // A card purchase is spent the moment it's made, but the money only
          // leaves the account when the fatura is paid — that gap is the whole
          // illusion of "there's still plenty left".
          if (t.status !== "PAID") variableOnCardUnpaid += amount;
        }
      }
    }

    // Targets resolve only now: a share-of-income budget needs the month's
    // income, which the loop above just summed.
    const resolvedTarget = (source: string) =>
      shared.budgetGroups
        .filter((bg) => bg.sourceType === source)
        .reduce(
          (sum, bg) =>
            sum +
            resolveBudgetTarget(
              { monthlyTarget: bg.monthlyTarget, incomePct: bg.incomePct },
              shared.overrides.get(bg.id),
              expectedIncome,
            ),
          0,
        );

    const investmentFloor = resolvedTarget("INVESTMENTS");
    const goalTarget = resolvedTarget("FUND_DEPOSITS");

    const investmentGroups = shared.budgetGroups.filter((bg) => bg.sourceType === "INVESTMENTS");
    const incomePcts = investmentGroups
      .map((bg) => bg.incomePct)
      .filter((pct): pct is number => pct !== null && pct > 0);
    const investmentIncomePct =
      incomePcts.length > 0 ? round2(incomePcts.reduce((sum, pct) => sum + pct, 0)) : null;
    const stretchTarget = round2(
      investmentGroups.reduce((sum, bg) => sum + (bg.stretchTarget ?? 0), 0),
    );

    const investmentReserved = Math.max(investmentFloor, invested);
    const goalReserved = Math.max(goalTarget, goalDeposited);
    const fixedCommitted = installmentCommitted + recurringCommitted;
    const safetyMargin = round2(expectedIncome * (safetyMarginPct / 100));

    const allowance = round2(
      expectedIncome - fixedCommitted - investmentReserved - goalReserved - safetyMargin,
    );
    const stillAvailable = round2(allowance - variableSpent);
    const daysRemaining = this.daysRemaining(year, m);

    // The stretch never claims anything: whatever was invested past the floor
    // counts toward it, and the rest only "fits" as far as today's slack goes.
    const stretchInvested = round2(Math.max(0, invested - investmentFloor));
    const stretchAffordable = round2(
      Math.min(Math.max(0, stretchTarget - stretchInvested), Math.max(0, stillAvailable)),
    );

    const goals = this.buildGoals(shared.goalFunds, year, m);
    const goalsRequiredMonthly = round2(goals.reduce((sum, g) => sum + g.requiredMonthly, 0));
    const reservedForFuture = round2(investmentReserved + goalReserved);

    return {
      month,
      safetyMarginPct,
      expectedIncome: round2(expectedIncome),
      installmentCommitted: round2(installmentCommitted),
      recurringCommitted: round2(recurringCommitted),
      fixedCommitted: round2(fixedCommitted),
      investmentFloor: round2(investmentFloor),
      invested: round2(invested),
      investmentReserved: round2(investmentReserved),
      goalTarget: round2(goalTarget),
      goalDeposited: round2(goalDeposited),
      goalReserved: round2(goalReserved),
      safetyMargin,
      allowance,
      variableSpent: round2(variableSpent),
      variableOnCard: round2(variableOnCard),
      variableOnCardUnpaid: round2(variableOnCardUnpaid),
      stillAvailable,
      spentPct: allowance > 0 ? Math.round((variableSpent / allowance) * 1000) / 10 : null,
      daysRemaining,
      dailyPace: daysRemaining > 0 ? round2(stillAvailable / daysRemaining) : null,
      reservedForFuture,
      goalsRequiredMonthly,
      goalsCoverage: round2(reservedForFuture - goalsRequiredMonthly),
      goals,
      investmentIncomePct,
      stretchTarget,
      stretchInvested,
      stretchAffordable,
    };
  }

  /**
   * Days left in the viewed month, counting today. A past month has none (the
   * pace line is meaningless), a future month has all of them.
   */
  private daysRemaining(year: number, month: number): number {
    const now = new Date();
    const daysInMonth = new Date(year, month, 0).getDate();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    if (year > currentYear || (year === currentYear && month > currentMonth)) {
      return daysInMonth;
    }
    if (year < currentYear || (year === currentYear && month < currentMonth)) {
      return 0;
    }
    return daysInMonth - now.getDate() + 1;
  }

  /**
   * What each goal with a target and a deadline still needs per month. Once the
   * deadline is in the past (or is the viewed month itself) the whole shortfall
   * is due at once, so it lands on a single month rather than dividing by zero.
   */
  private buildGoals(funds: AllowanceGoalRow[], year: number, month: number): AllowanceGoal[] {
    return funds
      .map((f) => {
        const current = round2(
          f.amount +
            f.contributions.filter((c) => !c.isPlanned).reduce((sum, c) => sum + c.amount, 0),
        );
        const monthsRemaining = Math.max(
          0,
          (f.deadline.getUTCFullYear() - year) * 12 + (f.deadline.getUTCMonth() + 1 - month),
        );
        const shortfall = Math.max(0, f.targetAmount - current);
        return {
          fundId: f.id,
          name: f.name,
          target: round2(f.targetAmount),
          current,
          deadline: f.deadline.toISOString().slice(0, 10),
          monthsRemaining,
          requiredMonthly: round2(shortfall / Math.max(1, monthsRemaining)),
        };
      })
      .filter((g) => g.target > 0)
      .sort((a, b) => b.requiredMonthly - a.requiredMonthly);
  }
}
