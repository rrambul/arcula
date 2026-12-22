import type { BudgetGroupSource } from "@arcula/shared-types";
import { isSavingsBudget, round2 } from "@arcula/shared-utils";

/** One budget as the plan-gap check reads it: what it is, its month target and what it used. */
export interface PlanGapRow {
  sourceType: BudgetGroupSource;
  target: number;
  actual: number;
}

/**
 * The room the spending budgets still have this month: each one's target
 * minus what it used, never below zero (a budget gone over does not give room
 * back to another). Savings budgets are left out: their "to go" is money to
 * put away, not to spend.
 */
export function unusedSpendingTarget(rows: readonly PlanGapRow[]): number {
  return round2(
    rows
      .filter((r) => !isSavingsBudget(r.sourceType))
      .reduce((sum, r) => sum + Math.max(0, r.target - r.actual), 0),
  );
}

/** The budgets promise more room than the month's plan leaves. */
export interface PlanGap {
  /** The spending budgets' unused target. */
  unused: number;
  /** What the month's plan still leaves to spend (the dashboard's headline); negative when short. */
  available: number;
}

/**
 * Whether the budgets' unused target is more than the month's plan still
 * leaves to spend (`stillAvailable`, the allowance). Null when it is not, when
 * the budgets have no room left, or while the allowance loads. Only one number
 * on screen answers "how much can I spend"; this says when the budgets'
 * targets can't all be used.
 */
export function planGap(unused: number, stillAvailable: number | null | undefined): PlanGap | null {
  if (stillAvailable == null || unused <= 0) return null;
  const available = round2(stillAvailable);
  return available < round2(unused) ? { unused: round2(unused), available } : null;
}
