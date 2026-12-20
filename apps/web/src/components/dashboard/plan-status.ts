import type { BudgetGroupSummary } from "@arcula/shared-types";
import { isSavingsBudget, round2 } from "@arcula/shared-utils";

/** Something in the month's plan that needs a look, worst first. */
export type PlanStatusItem =
  | { kind: "overdue"; amount: number }
  | { kind: "budgetOver"; budgetGroupId: string; name: string; pct: number; over: number }
  | { kind: "budgetsOverIncome"; amount: number }
  | { kind: "wishlistShort"; amount: number }
  | { kind: "commitmentHigh"; pct: number };

/** Danger: money is already off plan. Warning: it will be if nothing changes. */
export type PlanStatusTone = "danger" | "warning";

export function planStatusTone(item: PlanStatusItem): PlanStatusTone {
  return item.kind === "overdue" || item.kind === "budgetOver" ? "danger" : "warning";
}

/** The share of future income committed from which the commitments card turns red. */
export const COMMITMENT_HIGH_PCT = 50;

export interface PlanStatusInput {
  budgets: ReadonlyArray<
    Pick<BudgetGroupSummary, "budgetGroupId" | "name" | "monthlyTarget" | "actual" | "sourceType">
  >;
  income: number;
  overdueExpenses: number;
  /** "Ainda posso gastar"; null while the allowance loads. */
  stillAvailable: number | null;
  /** The month's wishlist that is not bought or scheduled yet. */
  plannedWishlist: number;
  /** Average share of the coming months' income already committed; null while loading or without income. */
  committedPct: number | null;
}

/**
 * The answer to "is the plan on track this month?", as the list of things that
 * are not. Empty means on track. Kept pure so the dashboard's fold can show it
 * next to the allowance instead of leaving the bad news to cards far below.
 *
 * Savings budgets (investments, goal deposits) are "good when full", so being
 * under their target mid-month is not flagged here: the allowance card already
 * shows the aporte's progress.
 */
export function planStatusItems(input: PlanStatusInput): PlanStatusItem[] {
  const items: PlanStatusItem[] = [];

  if (input.overdueExpenses > 0) items.push({ kind: "overdue", amount: input.overdueExpenses });

  const over = input.budgets
    .filter(
      (b) => !isSavingsBudget(b.sourceType) && b.monthlyTarget > 0 && b.actual > b.monthlyTarget,
    )
    .map((b) => ({
      kind: "budgetOver" as const,
      budgetGroupId: b.budgetGroupId,
      name: b.name,
      pct: Math.round((b.actual / b.monthlyTarget) * 100),
      over: round2(b.actual - b.monthlyTarget),
    }))
    .sort((a, b) => b.pct - a.pct);
  items.push(...over);

  const totalTarget = input.budgets.reduce((sum, b) => sum + b.monthlyTarget, 0);
  if (input.income > 0 && totalTarget > input.income) {
    items.push({ kind: "budgetsOverIncome", amount: round2(totalTarget - input.income) });
  }

  if (input.stillAvailable !== null && input.plannedWishlist > 0) {
    const leftover = round2(input.stillAvailable - input.plannedWishlist);
    if (leftover < 0) items.push({ kind: "wishlistShort", amount: Math.abs(leftover) });
  }

  if (input.committedPct !== null && input.committedPct >= COMMITMENT_HIGH_PCT) {
    items.push({ kind: "commitmentHigh", pct: input.committedPct });
  }

  return items;
}
