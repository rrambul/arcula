import { BudgetGroupSource } from "@arcula/shared-types";
import type { BudgetGroup } from "@arcula/shared-types";

/** What a budget tracks; anything that is not investments or goals tracks expense categories. */
export type BudgetSourceKind = "CATEGORIES" | "INVESTMENTS" | "FUND_DEPOSITS";

export function budgetSourceOf(group: Pick<BudgetGroup, "sourceType">): BudgetSourceKind {
  if (group.sourceType === BudgetGroupSource.INVESTMENTS) return "INVESTMENTS";
  if (group.sourceType === BudgetGroupSource.FUND_DEPOSITS) return "FUND_DEPOSITS";
  return "CATEGORIES";
}
