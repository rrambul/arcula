import type { BudgetGroupSummary } from "@arcula/shared-types";
import { isSavingsBudget } from "@arcula/shared-utils";

export interface BudgetProgress {
  /** 0–100, capped, for the progress bar. */
  pct: number;
  /** monthlyTarget − actual (negative when past the target). */
  remaining: number;
  /** A spending budget past its target. Never true for a savings budget. */
  over: boolean;
  /** An INVESTMENTS/FUND_DEPOSITS budget: reaching the target is the point. */
  savings: boolean;
  /** A savings budget at or past its target. */
  reached: boolean;
}

/** Spend-vs-target figures for a budget group. */
export function computeBudgetProgress(
  group: Pick<BudgetGroupSummary, "monthlyTarget" | "actual" | "sourceType">,
): BudgetProgress {
  const { monthlyTarget, actual } = group;
  const pct = monthlyTarget > 0 ? Math.min(Math.round((actual / monthlyTarget) * 100), 100) : 0;
  const remaining = monthlyTarget - actual;
  const savings = isSavingsBudget(group.sourceType);
  return {
    pct,
    remaining,
    over: !savings && actual > monthlyTarget,
    savings,
    reached: savings && remaining <= 0,
  };
}

/**
 * The line under a budget's bar, as the web words it: spending budgets read
 * "X left" / "X over budget"; savings budgets read "X to go" / "Target reached".
 */
export function budgetRemainingLabel(
  progress: BudgetProgress,
  formatAmount: (value: number) => string,
): string {
  const { remaining, savings } = progress;
  if (savings) return remaining > 0 ? `${formatAmount(remaining)} to go` : "Target reached";
  return remaining >= 0
    ? `${formatAmount(remaining)} left`
    : `${formatAmount(-remaining)} over budget`;
}
