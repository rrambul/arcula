import { describe, it, expect } from "vitest";
import { BudgetGroupSource } from "@arcula/shared-types";
import { planStatusItems, planStatusTone, type PlanStatusInput } from "./plan-status";

const base: PlanStatusInput = {
  budgets: [],
  income: 10000,
  overdueExpenses: 0,
  stillAvailable: 1000,
  plannedWishlist: 0,
  committedPct: 20,
};

const budget = (over: Partial<PlanStatusInput["budgets"][number]>) => ({
  budgetGroupId: "bg",
  name: "Essenciais",
  monthlyTarget: 1000,
  actual: 500,
  sourceType: BudgetGroupSource.CATEGORIES,
  ...over,
});

describe("planStatusItems", () => {
  it("is empty when the plan is on track", () => {
    expect(planStatusItems({ ...base, budgets: [budget({})] })).toEqual([]);
  });

  it("flags overdue bills first and spending budgets over target, worst first", () => {
    const items = planStatusItems({
      ...base,
      overdueExpenses: 120,
      budgets: [
        budget({ budgetGroupId: "a", name: "A", actual: 1020 }),
        budget({ budgetGroupId: "b", name: "B", actual: 1500 }),
      ],
    });
    expect(items).toEqual([
      { kind: "overdue", amount: 120 },
      { kind: "budgetOver", budgetGroupId: "b", name: "B", pct: 150, over: 500 },
      { kind: "budgetOver", budgetGroupId: "a", name: "A", pct: 102, over: 20 },
    ]);
  });

  it("does not flag savings budgets or budgets without a target", () => {
    const items = planStatusItems({
      ...base,
      budgets: [
        budget({ sourceType: BudgetGroupSource.INVESTMENTS, actual: 3000 }),
        budget({ sourceType: BudgetGroupSource.FUND_DEPOSITS, actual: 0 }),
        budget({ monthlyTarget: 0, actual: 50 }),
      ],
    });
    expect(items).toEqual([]);
  });

  it("flags budgets that add up to more than the month's income", () => {
    const items = planStatusItems({
      ...base,
      income: 1500,
      budgets: [
        budget({ monthlyTarget: 1000 }),
        budget({ budgetGroupId: "b", monthlyTarget: 800 }),
      ],
    });
    expect(items).toEqual([{ kind: "budgetsOverIncome", amount: 300 }]);
  });

  it("flags a wishlist that does not fit what is left, but not while the allowance loads", () => {
    expect(planStatusItems({ ...base, plannedWishlist: 1200.5 })).toEqual([
      { kind: "wishlistShort", amount: 200.5 },
    ]);
    expect(planStatusItems({ ...base, plannedWishlist: 900 })).toEqual([]);
    expect(planStatusItems({ ...base, stillAvailable: null, plannedWishlist: 5000 })).toEqual([]);
  });

  it("flags future income committed from 50%", () => {
    expect(planStatusItems({ ...base, committedPct: 50 })).toEqual([
      { kind: "commitmentHigh", pct: 50 },
    ]);
    expect(planStatusItems({ ...base, committedPct: 49.9 })).toEqual([]);
    expect(planStatusItems({ ...base, committedPct: null })).toEqual([]);
  });
});

describe("planStatusTone", () => {
  it("is danger for money already off plan and warning for the rest", () => {
    expect(planStatusTone({ kind: "overdue", amount: 1 })).toBe("danger");
    expect(
      planStatusTone({ kind: "budgetOver", budgetGroupId: "a", name: "A", pct: 110, over: 1 }),
    ).toBe("danger");
    expect(planStatusTone({ kind: "wishlistShort", amount: 1 })).toBe("warning");
    expect(planStatusTone({ kind: "commitmentHigh", pct: 60 })).toBe("warning");
    expect(planStatusTone({ kind: "budgetsOverIncome", amount: 1 })).toBe("warning");
  });
});
