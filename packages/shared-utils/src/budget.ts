import { BudgetGroupSource } from "@arcula/shared-types";
import type { BudgetGroup } from "@arcula/shared-types";

/** INVESTMENTS and FUND_DEPOSITS budgets are targets to reach, not limits to stay under. */
export function isSavingsBudget(sourceType: BudgetGroupSource): boolean {
  return (
    sourceType === BudgetGroupSource.INVESTMENTS || sourceType === BudgetGroupSource.FUND_DEPOSITS
  );
}

/**
 * The ids assigned to a budget: positions, goals or expense categories, by its
 * source. Pass `sourceType` to read the list for another source than the
 * group's own (a form switching the source keeps the stored ids per source).
 */
export function assignedIdsFor(
  group: Pick<BudgetGroup, "sourceType" | "categoryIds" | "investmentIds" | "fundIds">,
  sourceType: BudgetGroupSource = group.sourceType,
): string[] {
  if (sourceType === BudgetGroupSource.INVESTMENTS) return group.investmentIds ?? [];
  if (sourceType === BudgetGroupSource.FUND_DEPOSITS) return group.fundIds ?? [];
  return group.categoryIds ?? [];
}
