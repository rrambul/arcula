import { describe, it, expect } from "vitest";
import { BudgetGroupSource, type BudgetGroup } from "@arcula/shared-types";
import {
  computeBudgetProgress,
  computeBudgetTotals,
  overIncomeBy,
  overTargetBudgets,
  resolveMonthTarget,
  spendingOutsideBudgets,
} from "./budget-totals";

const group = (id: string, sourceType: BudgetGroupSource, monthlyTarget: number) =>
  ({ id, name: id, monthlyTarget, sourceType }) as BudgetGroup;

const actual: Record<string, number> = { food: 700, fun: 450, aporte: 1000, trip: 200 };
const groups = [
  group("food", BudgetGroupSource.CATEGORIES, 800),
  group("fun", BudgetGroupSource.CATEGORIES, 300),
  group("aporte", BudgetGroupSource.INVESTMENTS, 1500),
  group("trip", BudgetGroupSource.FUND_DEPOSITS, 500),
];

describe("computeBudgetTotals", () => {
  it("totals spending budgets apart from investing and goal-deposit budgets", () => {
    const totals = computeBudgetTotals(
      groups,
      (g) => g.monthlyTarget,
      (g) => actual[g.id] ?? 0,
    );
    expect(totals.spending).toEqual({ budgeted: 1100, spent: 1150, left: -50 });
    expect(totals.savings).toEqual({ target: 2000, saved: 1200 });
  });

  it("returns null for a kind of budget the user has none of", () => {
    const onlySpending = computeBudgetTotals(
      groups.slice(0, 2),
      (g) => g.monthlyTarget,
      () => 0,
    );
    expect(onlySpending.savings).toBeNull();
    const onlySavings = computeBudgetTotals(
      groups.slice(2),
      (g) => g.monthlyTarget,
      () => 0,
    );
    expect(onlySavings.spending).toBeNull();
  });
});

describe("resolveMonthTarget", () => {
  it("lets a per-month override win over everything", () => {
    expect(resolveMonthTarget({ incomePct: 20, monthlyTarget: 3000 }, 4000, 5000)).toBe(4000);
  });

  it("uses the resolved target only for a share-of-income budget", () => {
    expect(resolveMonthTarget({ incomePct: 20, monthlyTarget: 3000 }, undefined, 5000)).toBe(5000);
    expect(resolveMonthTarget({ incomePct: null, monthlyTarget: 3000 }, undefined, 5000)).toBe(
      3000,
    );
  });

  it("falls back to the standing amount when the summary has no target", () => {
    expect(resolveMonthTarget({ incomePct: 20, monthlyTarget: 3000 }, undefined, undefined)).toBe(
      3000,
    );
  });
});

describe("computeBudgetProgress", () => {
  const spending = { sourceType: BudgetGroupSource.CATEGORIES };
  const savings = { sourceType: BudgetGroupSource.INVESTMENTS };

  it("leaves a spending budget under 80% in its own color", () => {
    expect(computeBudgetProgress(spending, 1000, 400)).toEqual({
      pct: 40,
      isOver: false,
      barTone: null,
      remaining: 600,
      remainingState: "left",
    });
  });

  it("warns at 80% and flags a spending budget that went over", () => {
    expect(computeBudgetProgress(spending, 1000, 800).barTone).toBe("warn");
    expect(computeBudgetProgress(spending, 1000, 1000).remainingState).toBe("left");
    expect(computeBudgetProgress(spending, 1000, 1200)).toEqual({
      pct: 120,
      isOver: true,
      barTone: "bad",
      remaining: -200,
      remainingState: "over",
    });
  });

  it("inverts the tones for a savings budget and never calls it over", () => {
    expect(computeBudgetProgress(savings, 1000, 400)).toMatchObject({
      barTone: "bad",
      remainingState: "toGo",
    });
    expect(computeBudgetProgress(savings, 1000, 500).barTone).toBe("warn");
    expect(computeBudgetProgress(savings, 1000, 1000)).toMatchObject({
      barTone: "good",
      isOver: false,
      remainingState: "reached",
    });
    expect(computeBudgetProgress(savings, 1000, 1500).isOver).toBe(false);
  });

  it("reports 0% for a zero target", () => {
    expect(computeBudgetProgress(spending, 0, 50).pct).toBe(0);
    expect(computeBudgetProgress(spending, 0, 50).isOver).toBe(true);
  });
});

describe("overIncomeBy", () => {
  it("is how far the targets pass the income, and 0 when they fit", () => {
    expect(overIncomeBy(6200, 6000)).toBe(200);
    expect(overIncomeBy(5000, 6000)).toBe(0);
  });

  it("is 0 when the month has no income to compare with", () => {
    expect(overIncomeBy(6200, 0)).toBe(0);
    expect(overIncomeBy(6200, undefined)).toBe(0);
  });
});

describe("overTargetBudgets", () => {
  it("lists only spending budgets past their target, the worst first", () => {
    const over = overTargetBudgets(
      [...groups, group("rent", BudgetGroupSource.CATEGORIES, 100)],
      (g) => g.monthlyTarget,
      (g) => ({ ...actual, rent: 900 })[g.id] ?? 0,
    );
    // "aporte" and "trip" are savings budgets: below or above, they are never "over".
    expect(over).toEqual([
      { id: "rent", name: "rent", over: 800 },
      { id: "fun", name: "fun", over: 150 },
    ]);
  });
});

describe("spendingOutsideBudgets", () => {
  const spending = [
    { ...group("essentials", BudgetGroupSource.CATEGORIES, 1000), categoryIds: ["c-rent"] },
    // A savings budget's categories don't count as tracked spending.
    { ...group("aporte", BudgetGroupSource.INVESTMENTS, 1000), categoryIds: ["c-pets"] },
  ] as BudgetGroup[];

  it("sums the spending in categories no spending budget tracks, largest first", () => {
    const outside = spendingOutsideBudgets(
      [
        { categoryId: "c-rent", categoryName: "Moradia", total: 2000 },
        { categoryId: "c-fun", categoryName: "Lazer", total: 120.1 },
        { categoryId: "c-pets", categoryName: "Pets", total: 200.2 },
        { categoryId: "c-zero", categoryName: "Nada", total: 0 },
      ],
      spending,
    );
    expect(outside).toEqual({
      total: 320.3,
      categories: [
        { categoryId: "c-pets", name: "Pets", total: 200.2 },
        { categoryId: "c-fun", name: "Lazer", total: 120.1 },
      ],
    });
  });

  it("leaves out the ledger's investment and goal categories", () => {
    const outside = spendingOutsideBudgets(
      [
        { categoryId: "c-inv", categoryName: "Investimentos", total: 1000 },
        { categoryId: "c-goal", categoryName: "Cofrinhos", total: 300 },
      ],
      spending,
    );
    expect(outside).toEqual({ total: 0, categories: [] });
  });
});
