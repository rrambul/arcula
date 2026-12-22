import { describe, it, expect } from "vitest";
import { BudgetGroupSource } from "@arcula/shared-types";
import { planGap, unusedSpendingTarget } from "./plan-gap";

describe("unusedSpendingTarget", () => {
  it("adds what each spending budget has left, an overspent one counting as none", () => {
    expect(
      unusedSpendingTarget([
        { sourceType: BudgetGroupSource.CATEGORIES, target: 5000, actual: 0 },
        { sourceType: BudgetGroupSource.CATEGORIES, target: 800, actual: 300.55 },
        { sourceType: BudgetGroupSource.CATEGORIES, target: 300, actual: 450 },
      ]),
    ).toBe(5499.45);
  });

  it("leaves savings budgets out", () => {
    expect(
      unusedSpendingTarget([
        { sourceType: BudgetGroupSource.INVESTMENTS, target: 1500, actual: 0 },
        { sourceType: BudgetGroupSource.FUND_DEPOSITS, target: 500, actual: 100 },
      ]),
    ).toBe(0);
  });
});

describe("planGap", () => {
  it("flags budgets with more room than the plan leaves, a negative plan included", () => {
    expect(planGap(5000, -1170.77)).toEqual({ unused: 5000, available: -1170.77 });
    expect(planGap(5000, 1200)).toEqual({ unused: 5000, available: 1200 });
  });

  it("stays quiet when the plan covers the budgets' room", () => {
    expect(planGap(5000, 5000)).toBeNull();
    expect(planGap(5000, 6200.1)).toBeNull();
  });

  it("stays quiet without room in the budgets or while the allowance loads", () => {
    expect(planGap(0, -300)).toBeNull();
    expect(planGap(5000, null)).toBeNull();
    expect(planGap(5000, undefined)).toBeNull();
  });

  it("compares in cents, so a float crumb is no gap", () => {
    expect(planGap(0.1 + 0.2, 0.3)).toBeNull();
  });
});
