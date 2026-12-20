import { describe, expect, it } from "vitest";
import { BudgetGroupSource } from "@arcula/shared-types";
import { assignedIdsFor, isSavingsBudget } from "./budget";

const ids = { categoryIds: ["c1"], investmentIds: ["i1"], fundIds: ["f1"] };

describe("isSavingsBudget", () => {
  it("is true for investing and goal-deposit budgets only", () => {
    expect(isSavingsBudget(BudgetGroupSource.INVESTMENTS)).toBe(true);
    expect(isSavingsBudget(BudgetGroupSource.FUND_DEPOSITS)).toBe(true);
    expect(isSavingsBudget(BudgetGroupSource.CATEGORIES)).toBe(false);
  });
});

describe("assignedIdsFor", () => {
  it("reads the id list that matches the budget's source", () => {
    expect(assignedIdsFor({ sourceType: BudgetGroupSource.CATEGORIES, ...ids })).toEqual(["c1"]);
    expect(assignedIdsFor({ sourceType: BudgetGroupSource.INVESTMENTS, ...ids })).toEqual(["i1"]);
    expect(assignedIdsFor({ sourceType: BudgetGroupSource.FUND_DEPOSITS, ...ids })).toEqual(["f1"]);
  });

  it("reads another source's list when asked", () => {
    const group = { sourceType: BudgetGroupSource.CATEGORIES, ...ids };
    expect(assignedIdsFor(group, BudgetGroupSource.INVESTMENTS)).toEqual(["i1"]);
    expect(assignedIdsFor(group, BudgetGroupSource.FUND_DEPOSITS)).toEqual(["f1"]);
  });

  it("returns an empty list when nothing is assigned", () => {
    expect(assignedIdsFor({ sourceType: BudgetGroupSource.INVESTMENTS })).toEqual([]);
    expect(
      assignedIdsFor({ sourceType: BudgetGroupSource.CATEGORIES }, BudgetGroupSource.FUND_DEPOSITS),
    ).toEqual([]);
  });
});
