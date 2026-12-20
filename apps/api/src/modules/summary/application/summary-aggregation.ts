import { resolveBudgetTarget, round2 } from "@arcula/shared-utils";
import type {
  BudgetGroupAmount,
  SummaryBudgetGroupRow,
  SummaryTransactionRow,
} from "./daos/monthly-summary.dao.interface";

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  color: string | null;
  total: number;
}

export interface PlannedVsRealized {
  plannedExpenses: number;
  realizedExpenses: number;
  plannedIncome: number;
  realizedIncome: number;
  overdueExpenses: number;
  overdueIncome: number;
}

export interface BudgetGroupSummaryItem {
  budgetGroupId: string;
  name: string;
  icon: string | null;
  color: string | null;
  monthlyTarget: number;
  actual: number;
  sourceType: string;
}

/**
 * The month's transactions tallied. Every figure is an exact sum: the caller
 * rounds what it exposes, and feeds the exact ones into the math that goes on
 * (the balance, a budget's share of the income).
 */
export interface TransactionTotals {
  totalIncome: number;
  totalExpenses: number;
  plannedVsRealized: PlannedVsRealized;
  expensesByCategory: CategoryBreakdownItem[];
  receivablesByCategory: CategoryBreakdownItem[];
}

interface SideTotals {
  total: number;
  planned: number;
  realized: number;
  overdue: number;
  byCategory: Map<string, CategoryBreakdownItem>;
}

/** One side of the ledger: income (realized when RECEIVED) or expenses (realized when PAID). */
function tally(
  rows: readonly SummaryTransactionRow[],
  realizedStatus: "RECEIVED" | "PAID",
): SideTotals {
  const side: SideTotals = { total: 0, planned: 0, realized: 0, overdue: 0, byCategory: new Map() };
  for (const t of rows) {
    const amount = t.amount;
    side.total += amount;
    if (t.status === realizedStatus) side.realized += amount;
    else if (t.status === "PLANNED") side.planned += amount;
    else if (t.status === "OVERDUE") side.overdue += amount;
    const existing = side.byCategory.get(t.categoryId);
    if (existing) {
      existing.total += amount;
    } else {
      side.byCategory.set(t.categoryId, {
        categoryId: t.categoryId,
        categoryName: t.categoryName,
        color: t.categoryColor,
        total: amount,
      });
    }
  }
  return side;
}

export function aggregateTransactions(rows: readonly SummaryTransactionRow[]): TransactionTotals {
  const income = tally(
    rows.filter((t) => t.type === "RECEIVABLE"),
    "RECEIVED",
  );
  const expenses = tally(
    rows.filter((t) => t.type !== "RECEIVABLE"),
    "PAID",
  );
  return {
    totalIncome: income.total,
    totalExpenses: expenses.total,
    plannedVsRealized: {
      plannedExpenses: expenses.planned,
      realizedExpenses: expenses.realized,
      plannedIncome: income.planned,
      realizedIncome: income.realized,
      overdueExpenses: expenses.overdue,
      overdueIncome: income.overdue,
    },
    expensesByCategory: [...expenses.byCategory.values()],
    receivablesByCategory: [...income.byCategory.values()],
  };
}

export interface BudgetActualInputs {
  /** The month's expenses per category, exact. */
  expensesByCategory: readonly CategoryBreakdownItem[];
  /** The month's income, exact: an INVESTMENTS group with `incomePct` targets its share of it. */
  totalIncome: number;
  /** Money put into each INVESTMENTS budget's assigned positions this month. */
  investedByBudget: readonly BudgetGroupAmount[];
  /** Deposits into each FUND_DEPOSITS budget's assigned goals this month. */
  depositedByBudget: readonly BudgetGroupAmount[];
  /** This month's per-group target overrides. */
  targetOverrides: readonly BudgetGroupAmount[];
}

const byBudgetGroup = (rows: readonly BudgetGroupAmount[]) =>
  new Map(rows.map((row) => [row.budgetGroupId, row.amount]));

/** What each budget group spent or put away this month against its resolved target, rounded to cents. */
export function budgetGroupActuals(
  groups: readonly SummaryBudgetGroupRow[],
  inputs: BudgetActualInputs,
): BudgetGroupSummaryItem[] {
  // Each investment/goal budget tracks the money put into its *assigned* items
  // this month, keyed by budget id.
  const investmentTotalsByBudget = byBudgetGroup(inputs.investedByBudget);
  const fundTotalsByBudget = byBudgetGroup(inputs.depositedByBudget);
  // Per-month target overrides for this month, keyed by budget id. When a
  // group has no override for the month, its share of this month's income
  // applies (INVESTMENTS groups with `incomePct`), else the standing default —
  // the same `resolveBudgetTarget` the allowance uses, so "20% da renda" is
  // one number everywhere.
  const targetOverridesByBudget = byBudgetGroup(inputs.targetOverrides);

  return groups.map((bg) => {
    let actual = 0;
    if (bg.sourceType === "INVESTMENTS") {
      actual = investmentTotalsByBudget.get(bg.id) ?? 0;
    } else if (bg.sourceType === "FUND_DEPOSITS") {
      actual = fundTotalsByBudget.get(bg.id) ?? 0;
    } else {
      const categoryIds = new Set(bg.categoryIds);
      for (const category of inputs.expensesByCategory) {
        if (categoryIds.has(category.categoryId)) actual += category.total;
      }
    }
    return {
      budgetGroupId: bg.id,
      name: bg.name,
      icon: bg.icon,
      color: bg.color,
      monthlyTarget: resolveBudgetTarget(
        { monthlyTarget: bg.monthlyTarget, incomePct: bg.incomePct },
        targetOverridesByBudget.get(bg.id),
        inputs.totalIncome,
      ),
      actual: round2(actual),
      sourceType: bg.sourceType,
    };
  });
}
