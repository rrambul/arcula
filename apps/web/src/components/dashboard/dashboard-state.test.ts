import { describe, it, expect } from "vitest";
import { BudgetGroupSource } from "@arcula/shared-types";
import { computeDashboardState, investmentRate } from "./dashboard-state";
import { makeMonthTrendItem } from "@/test-utils";

type Summary = Parameters<typeof computeDashboardState>[0];

function summary(totalIncome: number, totalExpenses: number, budgets = 0): Summary {
  return {
    totalIncome,
    totalExpenses,
    budgetGroupSummary: Array.from({ length: budgets }, (_, i) => ({
      budgetGroupId: `b${i}`,
      name: "Budget",
      icon: null,
      color: null,
      monthlyTarget: 0,
      actual: 0,
      sourceType: BudgetGroupSource.CATEGORIES,
    })),
  };
}

describe("computeDashboardState", () => {
  it("shows getting-started and hides analytics when there is no data", () => {
    const state = computeDashboardState(summary(0, 0), [], undefined);
    expect(state.hasAnyData).toBe(false);
    expect(state.showGettingStarted).toBe(true);
  });

  it("hides getting-started and shows analytics once income and expense both exist", () => {
    const state = computeDashboardState(summary(5000, 3000), [], undefined);
    expect(state.hasIncome).toBe(true);
    expect(state.hasExpense).toBe(true);
    expect(state.hasAnyData).toBe(true);
    expect(state.showGettingStarted).toBe(false);
  });

  it("detects income/expense from the 6-month trend when the current month is empty", () => {
    const trend = [
      makeMonthTrendItem({ totalIncome: 0, totalExpenses: 0 }),
      makeMonthTrendItem({ totalIncome: 500, totalExpenses: 0 }),
    ];
    const state = computeDashboardState(summary(0, 0), trend, undefined);
    expect(state.hasIncome).toBe(true);
    expect(state.hasExpense).toBe(false);
    // expense still missing → keep guiding the user
    expect(state.showGettingStarted).toBe(true);
  });

  it("counts budgets or investments as data but keeps the checklist until income+expense", () => {
    const withBudget = computeDashboardState(summary(0, 0, 1), [], undefined);
    expect(withBudget.hasBudget).toBe(true);
    expect(withBudget.hasAnyData).toBe(true);
    expect(withBudget.showGettingStarted).toBe(true);

    const withInvestments = computeDashboardState(summary(0, 0), [], {
      totalActive: 1000,
      totalAllPlanned: 0,
    });
    expect(withInvestments.hasAnyData).toBe(true);
    expect(withInvestments.showGettingStarted).toBe(true);
  });
});

describe("investmentRate", () => {
  it("returns the fraction of income that was invested", () => {
    expect(investmentRate(1500, 5000)).toBeCloseTo(0.3, 6);
  });

  it("returns null when there is no income to compare against", () => {
    expect(investmentRate(1500, 0)).toBeNull();
  });

  it("is 0 when nothing was invested", () => {
    expect(investmentRate(0, 5000)).toBe(0);
  });
});
