import type { MonthTrendItem } from "@/features/transactions/api/use-summary";
import type { Fund, PurchaseWishlistItem } from "@arcula/shared-types";
import { toUtcMonth } from "@arcula/shared-utils";
import { wishlistCharges } from "@/lib/wishlist-charges";
import { getFundBalance } from "@/features/funds";

const roundCents = (value: number) => Math.round(value * 100) / 100;

export interface ProjectionMonth {
  /** Month bucket in `YYYY-MM` form. */
  month: string;
  /** Expected income for the month (RECEIVABLE, planned + realized). */
  income: number;
  /** Expected expenses for the month (planned + realized). */
  expenses: number;
  /** Planned (not purchased) wishlist spend for the month. */
  wishlist: number;
  /** Contingency buffer set aside for the month (a % of income). */
  contingency: number;
  /**
   * Money the month's investments, aportes and goal deposits take out of the
   * account, less its resgates. It leaves the account but stays saved.
   */
  movedToSavings: number;
  /**
   * The month's balance: income − expenses − wishlist − contingency −
   * movedToSavings. Without wishlist and buffer it is the dashboard's
   * projected balance for the month.
   */
  net: number;
  /** No income is entered for the month: its net counts only what goes out. */
  incomeMissing: boolean;
  /** Running accumulated savings (each month's net plus what it moved into savings), no yield. */
  cumulative: number;
  /** As `cumulative`, with monthly CDI compounding on a positive balance only. */
  cumulativeWithYield: number;
}

export interface ProjectionGoal {
  id: string;
  name: string;
  target: number;
  /** What the goal still needs: its target minus what it holds now, never below zero. */
  remaining: number;
  /** The goal's deadline as `YYYY-MM`, or null without one. */
  deadline: string | null;
}

export interface ProjectionResult {
  months: ProjectionMonth[];
  /**
   * What the goals (cofrinhos) with a target still need, combined: each one's
   * target minus what it holds now. Money already in a goal is not asked for
   * again.
   */
  goalTotal: number;
  /** Individual goals, for the legend/summary. */
  goals: ProjectionGoal[];
  /** Accumulated savings at the end of the horizon (no yield). */
  finalCumulative: number;
  /** Accumulated savings at the end of the horizon (with CDI yield). */
  finalCumulativeWithYield: number;
  /** finalCumulative − goalTotal (how much clears the goals, no yield). */
  surplusVsGoals: number;
  /** The months (`YYYY-MM`) with no income entered: the projection is incomplete for them. */
  monthsWithoutIncome: string[];
  /** Some month started below zero, so it earned no yield (a debt does not earn CDI). */
  yieldPaused: boolean;
}

/**
 * Month-by-month accumulated-savings projection, starting from `initialAmount`
 * (money already saved) at the first trend month. Each month adds
 * `income − expenses − plannedWishlist − contingency` to the running total;
 * the CDI variant additionally compounds the prior balance — the initial
 * amount included — at `monthlyRate` before adding the month, but only while
 * that balance is above zero: money owed earns no CDI.
 *
 * The month's `net` is its balance as the dashboard shows it: the money put
 * into investments and goals (`movedToSavings`) comes off it, because it
 * leaves the account. It is still saved, so the running total adds it back.
 *
 * `trend` should come from `GET /api/summary/trend` (forward-looking, deterministic,
 * includes planned transactions). Wishlist items are matched to months by their
 * planned date; purchased items and LONG_TERM items are excluded (only near-term,
 * short-term purchases count). Goals sum what every top-level fund (cofrinho)
 * with a target still needs: max(0, target − its balance), the balance being
 * the one the goals page shows (saved minus spent, planned contributions left
 * out). The starting amount is separate money: what the goals hold is already
 * taken off their total, so it must not go in the starting amount too.
 */
export function computeProjection(
  trend: MonthTrendItem[],
  wishlist: PurchaseWishlistItem[],
  funds: Fund[],
  monthlyRate: number,
  contingencyPct = 0,
  initialAmount = 0,
): ProjectionResult {
  // Sum planned (not purchased) SHORT-TERM wishlist per month. Long-term items
  // are excluded — they represent distant, less-certain intentions and would
  // distort a near-term savings projection.
  const wishlistByMonth = new Map<string, number>();
  for (const item of wishlist) {
    // Skip purchased, long-term, and items already scheduled as a transaction
    // (those are counted via trend expenses — counting them here would double).
    if (item.purchased || item.category === "LONG_TERM" || item.transactionId) continue;
    // An item in installments takes one installment a month, not its price at once.
    for (const charge of wishlistCharges(item)) {
      wishlistByMonth.set(charge.month, (wishlistByMonth.get(charge.month) ?? 0) + charge.amount);
    }
  }

  let cumulative = initialAmount;
  let cumulativeWithYield = initialAmount;
  let yieldPaused = false;
  const months: ProjectionMonth[] = trend.map((m) => {
    const wishlistSpend = wishlistByMonth.get(m.month) ?? 0;
    // Contingency buffer for the unforeseen — a share of the month's income,
    // rounded to cents.
    const contingency = Math.round(m.totalIncome * (contingencyPct / 100) * 100) / 100;
    const saved = m.totalIncome - m.totalExpenses - wishlistSpend - contingency;
    const net = roundCents(saved - m.movedToSavings);
    cumulative += saved;
    // A balance below zero is money owed: it earns no yield.
    if (cumulativeWithYield < 0 && monthlyRate > 0) yieldPaused = true;
    const yieldBase =
      cumulativeWithYield > 0 ? cumulativeWithYield * (1 + monthlyRate) : cumulativeWithYield;
    cumulativeWithYield = yieldBase + saved;
    return {
      month: m.month,
      income: m.totalIncome,
      expenses: m.totalExpenses,
      wishlist: wishlistSpend,
      contingency,
      movedToSavings: m.movedToSavings,
      net,
      incomeMissing: m.totalIncome <= 0,
      cumulative,
      cumulativeWithYield,
    };
  });

  const goals: ProjectionGoal[] = funds
    .filter((f) => f.parentId === null && f.targetAmount != null && f.targetAmount > 0)
    .map((f) => {
      const target = f.targetAmount as number;
      const remaining = Math.max(0, roundCents(target - getFundBalance(f).totalAmount));
      return {
        id: f.id,
        name: f.name,
        target,
        remaining,
        deadline: f.deadline ? toUtcMonth(f.deadline) : null,
      };
    });
  const goalTotal = roundCents(goals.reduce((sum, g) => sum + g.remaining, 0));

  const last = months[months.length - 1];
  const finalCumulative = last?.cumulative ?? initialAmount;
  const finalCumulativeWithYield = last?.cumulativeWithYield ?? initialAmount;

  return {
    months,
    goalTotal,
    goals,
    finalCumulative,
    finalCumulativeWithYield,
    surplusVsGoals: finalCumulative - goalTotal,
    monthsWithoutIncome: months.filter((m) => m.incomeMissing).map((m) => m.month),
    yieldPaused,
  };
}

/** Where the projection ends against the goals, as the page's one-line answer. */
export type ProjectionGoalStatus =
  /** No top-level goal has a target to compare with. */
  | { kind: "none" }
  /** The savings reach the goals' total in `month` and end `surplus` above it. */
  | { kind: "reached"; month: string; surplus: number }
  /** The savings end `shortfall` below the goals' total. */
  | { kind: "short"; shortfall: number }
  /**
   * The savings end below the goals' total, but some months have no income
   * entered: the projection can't tell yet, so it does not say "short".
   */
  | { kind: "incomplete"; months: string[] };

export interface ProjectionHeadline {
  /** The last projected month (`YYYY-MM`), or null when there is none. */
  lastMonth: string | null;
  /** Savings at the end of the horizon, without yield. */
  final: number;
  /** Some months have no income entered, so `final` is not a forecast yet. */
  incomplete: boolean;
  goal: ProjectionGoalStatus;
}

/**
 * The answer at the top of the page, from figures `computeProjection` already
 * worked out: how much there will be at the end, and whether and when that
 * passes the goals' total. Uses the no-yield curve, as the surplus does.
 *
 * Months with no income entered make a shortfall unknowable: adding their
 * income can only raise the savings, so "reached" still holds, but "short"
 * becomes "incomplete".
 */
export function projectionHeadline(result: ProjectionResult): ProjectionHeadline {
  const lastMonth = result.months[result.months.length - 1]?.month ?? null;
  const incomplete = result.monthsWithoutIncome.length > 0;
  const base = { lastMonth, final: result.finalCumulative, incomplete };
  if (result.goals.length === 0) return { ...base, goal: { kind: "none" } };
  if (result.surplusVsGoals < 0) {
    if (incomplete) {
      return { ...base, goal: { kind: "incomplete", months: result.monthsWithoutIncome } };
    }
    return { ...base, goal: { kind: "short", shortfall: -result.surplusVsGoals } };
  }
  const first = result.months.find((m) => m.cumulative >= result.goalTotal);
  // A starting amount already above the goals clears them in the first month.
  return {
    ...base,
    goal: {
      kind: "reached",
      month: first?.month ?? lastMonth ?? "",
      surplus: result.surplusVsGoals,
    },
  };
}

/**
 * True when the trend has nothing to project: no income and no expenses in
 * any month. The page then asks for data instead of drawing a plan of zeros.
 */
export function isProjectionEmpty(trend: MonthTrendItem[]): boolean {
  return trend.every((m) => m.totalIncome === 0 && m.totalExpenses === 0);
}

/**
 * Round axis ticks (steps of 1, 2, 2.5 or 5 times a power of ten) from `min`
 * to `max`, about `count` of them, always crossing zero. Null when there is no
 * range to divide. The chart sets its own ticks because its axis must reach
 * the goals' total, which Recharts then no longer rounds.
 */
export function niceTicks(min: number, max: number, count: number): number[] | null {
  const low = Math.min(min, 0);
  const high = Math.max(max, 0);
  if (!(high > low) || count < 2) return null;
  const raw = (high - low) / (count - 1);
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const residual = raw / magnitude;
  const nice =
    residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 2.5 ? 2.5 : residual <= 5 ? 5 : 10;
  const step = nice * magnitude;
  if (!Number.isFinite(step) || step <= 0) return null;
  const start = Math.floor(low / step) * step;
  const ticks: number[] = [];
  // The last tick is the first one at or above `high`, so the axis always
  // reaches it (0, 20 mil, 40 mil, 60 mil for goals of 45 mil).
  for (let i = 0; i <= count * 4; i++) {
    const v = start + i * step;
    ticks.push(Math.round(v * 100) / 100);
    if (v >= high - step * 1e-9) break;
  }
  return ticks;
}
