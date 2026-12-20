import { describe, it, expect } from "vitest";
import { BudgetGroupSource } from "@arcula/shared-types";
import { budgetSourceOf } from "./budget-sources";

describe("budgetSourceOf", () => {
  it("maps each source type to its kind", () => {
    expect(budgetSourceOf({ sourceType: BudgetGroupSource.CATEGORIES })).toBe("CATEGORIES");
    expect(budgetSourceOf({ sourceType: BudgetGroupSource.INVESTMENTS })).toBe("INVESTMENTS");
    expect(budgetSourceOf({ sourceType: BudgetGroupSource.FUND_DEPOSITS })).toBe("FUND_DEPOSITS");
  });

  it("treats a missing source type as categories", () => {
    expect(budgetSourceOf({ sourceType: undefined as never })).toBe("CATEGORIES");
  });
});
