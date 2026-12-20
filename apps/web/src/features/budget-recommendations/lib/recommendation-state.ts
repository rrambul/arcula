import type { BudgetGroup, BudgetRecommendation } from "@arcula/shared-types";

export type RecommendationStatus =
  /** The month's target already is the suggestion: nothing to do. */
  | "onTrack"
  /** This month's override is the suggestion. */
  | "appliedMonth"
  /** The standing default is the suggestion (and no override hides it). */
  | "isDefault"
  | "open";

export interface RecommendationState {
  /** The month's target as it stands now, not as it stood when the suggestion was made. */
  current: number;
  status: RecommendationStatus;
  /**
   * A share-of-income budget: its default is only the fallback for a month
   * with no income, so a suggestion can only become this month's override.
   */
  incomeShare: boolean;
}

/**
 * Where a saved suggestion stands against the budget's targets today. Derived
 * from the live targets, so "applied" survives a reload and goes away when
 * the target changes again.
 */
export function recommendationState(
  rec: Pick<BudgetRecommendation, "currentTarget" | "recommendedTarget">,
  group: Pick<BudgetGroup, "monthlyTarget" | "incomePct">,
  override: number | undefined,
): RecommendationState {
  const incomeShare = group.incomePct != null;
  const current = override ?? (incomeShare ? rec.currentTarget : group.monthlyTarget);
  const same = (a: number, b: number) => Math.abs(a - b) < 0.005;

  let status: RecommendationStatus;
  if (override !== undefined && same(override, rec.recommendedTarget)) status = "appliedMonth";
  else if (same(current, rec.recommendedTarget)) {
    status =
      !incomeShare && override === undefined && rec.currentTarget !== rec.recommendedTarget
        ? "isDefault"
        : "onTrack";
  } else status = "open";

  return { current, status, incomeShare };
}
