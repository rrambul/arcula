import { BudgetGroupSource, CategoryType } from "@arcula/shared-types";
import type { BudgetGroup, Category, Fund, Investment } from "@arcula/shared-types";
import { assignedIdsFor } from "@arcula/shared-utils";

import type { BudgetGroupInput } from "@/api/use-finances";
import type { ChipOption } from "@/components/forms";
import { COLOR_PALETTE } from "@/components/ui";
import { parseDecimalInput, parsePreciseDecimalInput } from "@/lib/decimal-input";

export type TargetMode = "fixed" | "share";

/** Every field the budget form edits, as the inputs hold them. */
export interface BudgetFormState {
  name: string;
  /** Raw monthly target text; accepts a decimal comma. */
  target: string;
  targetMode: TargetMode;
  /** Raw share-of-income text (0–100). */
  incomePct: string;
  /** Raw stretch goal text, or "" for none. */
  stretch: string;
  color: string;
  icon: string;
  sourceType: BudgetGroupSource;
  /** Ids picked in the assignments section, for the active source type. */
  assigned: string[];
}

/** The form's starting values: blank for a new budget, prefilled when editing. */
export function initialBudgetForm(existing?: BudgetGroup): BudgetFormState {
  return {
    name: existing?.name ?? "",
    target: existing ? String(existing.monthlyTarget) : "",
    targetMode: existing?.incomePct != null ? "share" : "fixed",
    incomePct: existing?.incomePct != null ? String(existing.incomePct) : "",
    stretch: existing?.stretchTarget != null ? String(existing.stretchTarget) : "",
    color: existing?.color ?? COLOR_PALETTE[0],
    icon: existing?.icon ?? "",
    sourceType: existing?.sourceType ?? BudgetGroupSource.CATEGORIES,
    // Seed the assignment selection from the group's stored IDs for the active source type.
    assigned: existing ? assignedIdsFor(existing, existing.sourceType) : [],
  };
}

/** Which optional parts of the form apply: only an investments budget has the share mode and the stretch goal. */
export function budgetFormModes(form: BudgetFormState): {
  isInvestments: boolean;
  shareMode: boolean;
} {
  const isInvestments = form.sourceType === BudgetGroupSource.INVESTMENTS;
  return { isInvestments, shareMode: isInvestments && form.targetMode === "share" };
}

/**
 * True when the form has a name and a positive target, a share of 0–100 in
 * share mode, a positive stretch goal (or none), and nothing is in flight.
 */
export function canSaveBudget(form: BudgetFormState, busy: boolean): boolean {
  const { isInvestments, shareMode } = budgetFormModes(form);
  const targetValue = parseDecimalInput(form.target);
  const incomePctValue = parsePreciseDecimalInput(form.incomePct);
  const stretchValue = parseDecimalInput(form.stretch);
  const shareValid = !shareMode || (incomePctValue > 0 && incomePctValue <= 100);
  const stretchValid = !isInvestments || form.stretch.trim() === "" || stretchValue > 0;
  return form.name.trim().length > 0 && targetValue > 0 && shareValid && stretchValid && !busy;
}

/** Builds the create/update payload. */
export function buildBudgetPayload(form: BudgetFormState): BudgetGroupInput {
  const { isInvestments, shareMode } = budgetFormModes(form);
  return {
    name: form.name.trim(),
    monthlyTarget: parseDecimalInput(form.target),
    icon: form.icon.trim() || null,
    color: form.color,
    sourceType: form.sourceType,
    // Only an investments budget carries a share of income or a stretch goal.
    incomePct: shareMode ? parsePreciseDecimalInput(form.incomePct) : null,
    stretchTarget:
      isInvestments && form.stretch.trim() !== "" ? parseDecimalInput(form.stretch) : null,
  };
}

/** The rows a budget of `sourceType` can be assigned. */
export function budgetAssignOptions(
  sourceType: BudgetGroupSource,
  data: {
    categories: Category[] | undefined;
    investments: Investment[] | undefined;
    funds: Fund[] | undefined;
  },
): ChipOption<string>[] {
  return sourceType === BudgetGroupSource.CATEGORIES
    ? (data.categories ?? [])
        .filter((c) => c.type === CategoryType.EXPENSE)
        .map((c) => ({ value: c.id, label: c.name, color: c.color }))
    : sourceType === BudgetGroupSource.INVESTMENTS
      ? (data.investments ?? []).map((i) => ({ value: i.id, label: i.name }))
      : (data.funds ?? [])
          .filter((f) => f.parentId === null)
          .map((f) => ({ value: f.id, label: f.name }));
}

/** What the assignments section says when there is nothing to assign. */
export function budgetAssignEmptyText(sourceType: BudgetGroupSource): string {
  return sourceType === BudgetGroupSource.CATEGORIES
    ? "No expense categories yet."
    : sourceType === BudgetGroupSource.INVESTMENTS
      ? "No investments yet."
      : "No goals yet.";
}
