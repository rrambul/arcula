import { BudgetGroupSource, CategoryType } from "@arcula/shared-types";
import type { BudgetGroup } from "@arcula/shared-types";
import { assignedIdsFor, isSavingsBudget, isSystemCategory } from "@arcula/shared-utils";

export interface BudgetTotals {
  /** Spending (CATEGORIES) budgets only. Null when the user has none. */
  spending: { budgeted: number; spent: number; left: number } | null;
  /** Investing and goal-deposit budgets. Null when the user has none. */
  savings: { target: number; saved: number } | null;
}

/**
 * The month's totals strip, split by what a budget means. Money invested or put
 * into a goal is not spending, and a savings budget's "to go" is not money
 * left to spend — summing them with the spending budgets made "Spent" count
 * aportes and "Remaining" mix the two.
 */
export function computeBudgetTotals(
  groups: BudgetGroup[],
  targetOf: (group: BudgetGroup) => number,
  actualOf: (group: BudgetGroup) => number,
): BudgetTotals {
  const spendingGroups = groups.filter((g) => !isSavingsBudget(g.sourceType));
  const savingsGroups = groups.filter((g) => isSavingsBudget(g.sourceType));
  const sum = (list: BudgetGroup[], f: (g: BudgetGroup) => number) =>
    Math.round(list.reduce((acc, g) => acc + f(g), 0) * 100) / 100;

  const spending =
    spendingGroups.length > 0
      ? (() => {
          const budgeted = sum(spendingGroups, targetOf);
          const spent = sum(spendingGroups, actualOf);
          return { budgeted, spent, left: Math.round((budgeted - spent) * 100) / 100 };
        })()
      : null;
  const savings =
    savingsGroups.length > 0
      ? { target: sum(savingsGroups, targetOf), saved: sum(savingsGroups, actualOf) }
      : null;

  return { spending, savings };
}

/**
 * The target a budget is measured against in a month: a per-month override
 * wins; a share-of-income budget uses what the summary resolved from the
 * month's income; anything else uses its standing amount.
 */
export function resolveMonthTarget(
  group: Pick<BudgetGroup, "incomePct" | "monthlyTarget">,
  override: number | undefined,
  resolvedTarget: number | undefined,
): number {
  return override ?? (group.incomePct != null ? resolvedTarget : undefined) ?? group.monthlyTarget;
}

/** good = emerald, warn = amber, bad = red, null = the budget's own color. */
export type BudgetBarTone = "good" | "warn" | "bad" | null;

/** toGo / reached for savings budgets, left / over for spending budgets. */
export type BudgetRemainingState = "toGo" | "reached" | "left" | "over";

export interface BudgetProgress {
  /** actual / target, rounded; 0 when the target is 0. Not capped at 100. */
  pct: number;
  /** Spending budgets only: actual went past the target. */
  isOver: boolean;
  barTone: BudgetBarTone;
  /** target - actual; negative when over. */
  remaining: number;
  remainingState: BudgetRemainingState;
}

/** How far one budget is through its month target. */
export function computeBudgetProgress(
  group: Pick<BudgetGroup, "sourceType">,
  target: number,
  actual: number,
): BudgetProgress {
  const pct = target > 0 ? Math.round((actual / target) * 100) : 0;

  // Spending budgets are "bad when full"; INVESTMENTS/FUND_DEPOSITS
  // budgets invert this — hitting the target is the point.
  const isSavings = isSavingsBudget(group.sourceType);
  const isOver = !isSavings && actual > target;
  const isClose = !isSavings && !isOver && pct >= 80;

  let barTone: BudgetBarTone;
  if (isSavings) {
    barTone = pct >= 100 ? "good" : pct >= 50 ? "warn" : "bad";
  } else {
    barTone = isOver ? "bad" : isClose ? "warn" : null;
  }

  const remaining = target - actual;
  let remainingState: BudgetRemainingState;
  if (isSavings) {
    remainingState = remaining > 0 ? "toGo" : "reached";
  } else {
    remainingState = remaining >= 0 ? "left" : "over";
  }

  return { pct, isOver, barTone, remaining, remainingState };
}

/**
 * How far the month's budget targets go past its income (0 when they fit, or
 * when the month has no income to compare with). Every budget counts, savings
 * ones too: it is money the plan commits out of that income.
 */
export function overIncomeBy(totalTarget: number, income: number | undefined): number {
  if (income == null || income <= 0) return 0;
  return Math.max(0, Math.round((totalTarget - income) * 100) / 100);
}

export interface OverTargetBudget {
  id: string;
  name: string;
  /** How much the month's spending went past the target. */
  over: number;
}

/** The spending budgets whose month went past the target, the worst first. */
export function overTargetBudgets(
  groups: BudgetGroup[],
  targetOf: (group: BudgetGroup) => number,
  actualOf: (group: BudgetGroup) => number,
): OverTargetBudget[] {
  return groups
    .filter((g) => !isSavingsBudget(g.sourceType))
    .map((g) => ({
      id: g.id,
      name: g.name,
      over: Math.round((actualOf(g) - targetOf(g)) * 100) / 100,
    }))
    .filter((b) => b.over > 0)
    .sort((a, b) => b.over - a.over);
}

export interface SpendingOutsideBudgets {
  total: number;
  /** The categories behind the total, the largest first. */
  categories: Array<{ categoryId: string; name: string; total: number }>;
}

/**
 * The month's spending in categories no spending budget tracks: a display
 * figure, so the budgets page can say what its "Spent" leaves out. The
 * categories the ledger files investments and goal deposits under are left
 * out too: the investment and goal budgets count that money already.
 */
export function spendingOutsideBudgets(
  expensesByCategory: ReadonlyArray<{ categoryId: string; categoryName: string; total: number }>,
  groups: BudgetGroup[],
): SpendingOutsideBudgets {
  const tracked = new Set(
    groups
      .filter((g) => !isSavingsBudget(g.sourceType))
      .flatMap((g) => assignedIdsFor(g, BudgetGroupSource.CATEGORIES)),
  );
  const categories = expensesByCategory
    .filter(
      (c) =>
        c.total > 0 &&
        !tracked.has(c.categoryId) &&
        !isSystemCategory({ name: c.categoryName, type: CategoryType.EXPENSE }),
    )
    .map((c) => ({ categoryId: c.categoryId, name: c.categoryName, total: c.total }))
    .sort((a, b) => b.total - a.total);
  const total = Math.round(categories.reduce((sum, c) => sum + c.total, 0) * 100) / 100;
  return { total, categories };
}
