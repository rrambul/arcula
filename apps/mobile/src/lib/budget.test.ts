import { describe, expect, it } from "vitest";
import { BudgetGroupSource } from "@arcula/shared-types";
import { budgetRemainingLabel, computeBudgetProgress } from "./budget";
import { makeBudgetGroupSummary } from "../test-utils";

describe("computeBudgetProgress", () => {
  it("computes percentage and remaining when under budget", () => {
    const p = computeBudgetProgress(makeBudgetGroupSummary({ monthlyTarget: 1000, actual: 600 }));
    expect(p.pct).toBe(60);
    expect(p.remaining).toBe(400);
    expect(p.over).toBe(false);
  });

  it("caps percentage at 100 and flags over budget", () => {
    const p = computeBudgetProgress(makeBudgetGroupSummary({ monthlyTarget: 1000, actual: 1300 }));
    expect(p.pct).toBe(100);
    expect(p.remaining).toBe(-300);
    expect(p.over).toBe(true);
  });

  it("handles a zero target without dividing by zero", () => {
    const p = computeBudgetProgress(makeBudgetGroupSummary({ monthlyTarget: 0, actual: 0 }));
    expect(p.pct).toBe(0);
    expect(p.over).toBe(false);
  });
});

describe("savings budgets", () => {
  const money = (v: number) => `R$${v}`;

  it("never flag a savings budget as over budget", () => {
    for (const sourceType of [BudgetGroupSource.INVESTMENTS, BudgetGroupSource.FUND_DEPOSITS]) {
      const p = computeBudgetProgress(
        makeBudgetGroupSummary({ monthlyTarget: 1000, actual: 1300, sourceType }),
      );
      expect(p.over).toBe(false);
      expect(p.savings).toBe(true);
      expect(p.reached).toBe(true);
    }
  });

  it("reads 'to go' / 'Target reached' for savings, 'left' / 'over budget' for spending", () => {
    const saving = (actual: number) =>
      budgetRemainingLabel(
        computeBudgetProgress(
          makeBudgetGroupSummary({
            monthlyTarget: 1000,
            actual,
            sourceType: BudgetGroupSource.INVESTMENTS,
          }),
        ),
        money,
      );
    expect(saving(600)).toBe("R$400 to go");
    expect(saving(1000)).toBe("Target reached");
    expect(saving(1300)).toBe("Target reached");

    const spending = (actual: number) =>
      budgetRemainingLabel(
        computeBudgetProgress(makeBudgetGroupSummary({ monthlyTarget: 1000, actual })),
        money,
      );
    expect(spending(600)).toBe("R$400 left");
    expect(spending(1000)).toBe("R$0 left");
    expect(spending(1300)).toBe("R$300 over budget");
  });
});
