import type { MonthlySummary } from "@arcula/shared-types";

type SummaryInput = Pick<MonthlySummary, "totalIncome" | "totalExpenses" | "budgetGroupSummary">;
type TrendInput = ReadonlyArray<{ totalIncome: number; totalExpenses: number }>;
type InvestmentInput = { totalActive?: number; totalAllPlanned?: number };

export interface DashboardState {
  hasIncome: boolean;
  hasExpense: boolean;
  hasBudget: boolean;
  /** Any financial data at all — gates the analytics (AI + breakdown) sections. */
  hasAnyData: boolean;
  /** Show the getting-started checklist until the core actions are done. */
  showGettingStarted: boolean;
}

/**
 * Derives the dashboard's first-run state from the loaded data. Kept pure so it
 * can be unit-tested without rendering the (chart- and hook-heavy) page.
 */
export function computeDashboardState(
  summary: SummaryInput | undefined,
  trend: TrendInput | undefined,
  investmentSummary: InvestmentInput | undefined,
): DashboardState {
  const trendItems = trend ?? [];
  const hasIncome = (summary?.totalIncome ?? 0) > 0 || trendItems.some((m) => m.totalIncome > 0);
  const hasExpense =
    (summary?.totalExpenses ?? 0) > 0 || trendItems.some((m) => m.totalExpenses > 0);
  const hasBudget = (summary?.budgetGroupSummary.length ?? 0) > 0;
  const hasInvestments =
    (investmentSummary?.totalActive ?? 0) > 0 || (investmentSummary?.totalAllPlanned ?? 0) > 0;
  const hasAnyData = hasIncome || hasExpense || hasBudget || hasInvestments;
  const showGettingStarted = !(hasIncome && hasExpense);
  return { hasIncome, hasExpense, hasBudget, hasAnyData, showGettingStarted };
}

/**
 * Share of the month's income that went into investments (new positions + aportes),
 * as a fraction (0.23 = 23%). Returns null when there's no income to compare against.
 */
export function investmentRate(invested: number, income: number): number | null {
  return income > 0 ? invested / income : null;
}
