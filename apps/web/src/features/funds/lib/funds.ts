import type { Fund, FundContribution } from "@arcula/shared-types";
import { toMonthString, toUtcMonth } from "@arcula/shared-utils";
import { formatMoneyInput, parseMoneyInput } from "@/lib/money-input";

/** The collapsible sections of a goal card; one of each kind is open at a time across the page. */
export type FundSection = "history" | "installments" | "spending";

/** A contribution together with the goal it was paid into. */
export type ContributionTarget = { parent: Fund; contribution: FundContribution };

export interface FundBalance {
  /** Opening amount plus every confirmed (non-planned) contribution. */
  totalAmount: number;
  /** Sum of the contributions still marked as planned. */
  plannedContributions: number;
  spent: number;
  available: number;
}

const roundCents = (value: number) => Math.round(value * 100) / 100;

/**
 * A goal's balance. The single definition used by the card and the
 * contribution dialog alike, so the two can never show different numbers.
 *
 * The total is the server's `totalAmount` (FundMapper: opening amount plus
 * confirmed contributions, rounded to cents). The same formula is the fallback
 * for a payload that doesn't carry it.
 */
export function getFundBalance(fund: Fund): FundBalance {
  const contributions = fund.contributions ?? [];
  const sum = (planned: boolean) =>
    contributions.filter((c) => c.isPlanned === planned).reduce((total, c) => total + c.amount, 0);
  const totalAmount = fund.totalAmount ?? roundCents(fund.amount + sum(false));
  const spent = fund.spent ?? 0;
  return {
    totalAmount,
    plannedContributions: roundCents(sum(true)),
    spent,
    available: roundCents(totalAmount - spent),
  };
}

export interface GoalProgress {
  /** Rounded percentage of the target, capped at 100. */
  goalPct: number;
  reached: boolean;
  /** Whole days until the deadline (negative once it has passed); null without a deadline. */
  daysLeft: number | null;
}

export function getGoalProgress(
  totalAmount: number,
  targetAmount: number,
  deadline: Date | string | null,
  now: number = Date.now(),
): GoalProgress {
  const goalPct = Math.min(Math.round((totalAmount / targetAmount) * 100), 100);
  const reached = totalAmount >= targetAmount;
  const daysLeft = deadline
    ? Math.ceil((new Date(deadline).getTime() - now) / (1000 * 60 * 60 * 24))
    : null;
  return { goalPct, reached, daysLeft };
}

/** Starting values for the inline "edit amounts" inputs, keyed by contribution id, as the locale types money. */
export function seedAmountEdits(
  contributions: FundContribution[],
  locale: string,
): Record<string, string> {
  const seed: Record<string, string> = {};
  for (const c of contributions) {
    seed[c.id] = formatMoneyInput(c.amount, locale);
  }
  return seed;
}

/** The edited amounts worth saving: valid, positive and different from the current amount. */
export function changedAmountItems(
  contributions: FundContribution[],
  amountEdits: Record<string, string>,
  locale: string,
): { id: string; amount: number }[] {
  return contributions.flatMap((c) => {
    const raw = amountEdits[c.id];
    if (raw === undefined) return [];
    const next = parseMoneyInput(raw, locale);
    if (!Number.isFinite(next) || next <= 0 || next === c.amount) return [];
    return [{ id: c.id, amount: next }];
  });
}

/**
 * What "available" becomes once a contribution is saved, for the dialog's
 * preview. It follows getFundBalance: only confirmed contributions count, so a
 * planned one leaves it where it is. When editing, the contribution's old
 * amount comes out first (only if it counted).
 */
export function previewAvailable({
  current,
  amount,
  isPlanned,
  original,
}: {
  current: number;
  amount: number;
  isPlanned: boolean;
  original?: { amount: number; isPlanned: boolean };
}): number {
  const base = original && !original.isPlanned ? current - original.amount : current;
  const added = isPlanned || !Number.isFinite(amount) ? 0 : amount;
  return roundCents(base + added);
}

/** Where a goal stands, which is also the order the page lists goals in. */
export type FundStatus = "overdue" | "dated" | "open" | "reached";

const STATUS_ORDER: Record<FundStatus, number> = { overdue: 0, dated: 1, open: 2, reached: 3 };

/**
 * A goal is reached once its total meets the target, overdue when its deadline
 * passed before that, dated when it has a target and a deadline still ahead,
 * and open otherwise (no target, or no deadline).
 */
export function getFundStatus(fund: Fund, now: number = Date.now()): FundStatus {
  const target = fund.targetAmount;
  if (target == null || target <= 0) return "open";
  const { reached, daysLeft } = getGoalProgress(
    getFundBalance(fund).totalAmount,
    target,
    fund.deadline,
    now,
  );
  if (reached) return "reached";
  if (daysLeft == null) return "open";
  return daysLeft < 0 ? "overdue" : "dated";
}

/**
 * Goals in the order they need attention: overdue first, then the nearest
 * deadline, then goals without one, and reached goals last. Ties keep the
 * server's order.
 */
export function sortFunds(funds: Fund[], now: number = Date.now()): Fund[] {
  const deadlineOf = (fund: Fund) =>
    fund.deadline ? new Date(fund.deadline).getTime() : Number.POSITIVE_INFINITY;
  return funds
    .map((fund, index) => ({ fund, index, status: getFundStatus(fund, now) }))
    .sort(
      (a, b) =>
        STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
        (a.status === "overdue" || a.status === "dated"
          ? deadlineOf(a.fund) - deadlineOf(b.fund)
          : 0) ||
        a.index - b.index,
    )
    .map(({ fund }) => fund);
}

export interface FundsSummary {
  /** Σ of each goal's total (opening amount plus confirmed contributions). */
  saved: number;
  /** Σ of each goal's available amount (total minus what was spent from it). */
  available: number;
  /**
   * Share of the targets filled, 0..1: each goal with a target counts what it
   * saved up to its target (as its own bar does), over the sum of the targets.
   * Null when no goal has a target.
   */
  targetsShare: number | null;
  overdue: number;
}

/** The page's overview: sums of the figures each card already shows. */
export function summarizeFunds(funds: Fund[], now: number = Date.now()): FundsSummary {
  let saved = 0;
  let available = 0;
  let towardTargets = 0;
  let targets = 0;
  let overdue = 0;
  for (const fund of funds) {
    const balance = getFundBalance(fund);
    saved += balance.totalAmount;
    available += balance.available;
    const target = fund.targetAmount;
    if (target != null && target > 0) {
      targets += target;
      towardTargets += Math.min(Math.max(balance.totalAmount, 0), target);
    }
    if (getFundStatus(fund, now) === "overdue") overdue += 1;
  }
  return {
    saved: roundCents(saved),
    available: roundCents(available),
    targetsShare: targets > 0 ? towardTargets / targets : null,
    overdue,
  };
}

export interface MonthlyPace {
  /** What to put away each month, in cents, rounded up so the last month is never short. */
  amount: number;
  /** The goal's deadline, the month the pace runs until. */
  deadline: Date | string;
}

/** A YYYY-MM month as a running month count, so two months subtract. */
const monthIndex = (month: string) => {
  const [year, m] = month.split("-").map(Number);
  return (year ?? 0) * 12 + (m ?? 1) - 1;
};

/**
 * How much a dated goal still needs each month: what is missing from the
 * target, measured like the progress bar (what was saved; spending from the goal
 * doesn't move it back, planned contributions don't count), spread over the
 * whole calendar months from this
 * month to the deadline month, at least one. Null when there is nothing to
 * pace: no target or deadline, the goal reached, or its deadline passed (the
 * card shows it overdue instead).
 */
export function getMonthlyPace(fund: Fund, now: number = Date.now()): MonthlyPace | null {
  const target = fund.targetAmount;
  if (target == null || target <= 0 || !fund.deadline) return null;
  if (getFundStatus(fund, now) !== "dated") return null;
  const missing = target - getFundBalance(fund).totalAmount;
  if (missing <= 0) return null;
  // The deadline is a date-only value (UTC midnight); "this month" is the user's own.
  const monthsLeft = Math.max(
    1,
    monthIndex(toUtcMonth(fund.deadline)) - monthIndex(toMonthString(new Date(now))),
  );
  // Rounded up to the cent (the epsilon absorbs float noise like 1000.0000001).
  const amount = Math.ceil((missing * 100) / monthsLeft - 1e-6) / 100;
  return { amount, deadline: fund.deadline };
}

/**
 * A soft check on the goal form's deadline: in the past, or before the day
 * the opening amount lands. Never blocks saving.
 */
export function deadlineWarning(
  deadline: Date | null | undefined,
  date: Date | null | undefined,
  today: Date,
): "past" | "beforeStart" | null {
  if (!deadline || Number.isNaN(deadline.getTime())) return null;
  if (deadline.getTime() < today.getTime()) return "past";
  if (date && !Number.isNaN(date.getTime()) && deadline.getTime() < date.getTime()) {
    return "beforeStart";
  }
  return null;
}
