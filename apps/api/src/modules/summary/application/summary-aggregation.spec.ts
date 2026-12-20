import { TransactionStatus, TransactionType } from "@arcula/shared-types";
import type {
  SummaryBudgetGroupRow,
  SummaryTransactionRow,
} from "./daos/monthly-summary.dao.interface";
import { aggregateTransactions, budgetGroupActuals } from "./summary-aggregation";

const tx = (over: Partial<SummaryTransactionRow> & { amount: number }): SummaryTransactionRow => ({
  type: TransactionType.EXPENSE,
  status: TransactionStatus.PAID,
  categoryId: "c1",
  categoryName: "Food",
  categoryColor: null,
  ...over,
});

const group = (over: Partial<SummaryBudgetGroupRow> & { id: string }): SummaryBudgetGroupRow => ({
  name: over.id,
  icon: null,
  color: null,
  monthlyTarget: 0,
  incomePct: null,
  sourceType: "CATEGORIES",
  categoryIds: [],
  ...over,
});

const noBudgetInputs = { investedByBudget: [], depositedByBudget: [], targetOverrides: [] };

describe("aggregateTransactions", () => {
  it("splits income from expenses and realized from planned and overdue", () => {
    const totals = aggregateTransactions([
      tx({
        amount: 3000,
        type: TransactionType.RECEIVABLE,
        status: TransactionStatus.RECEIVED,
        categoryId: "salary",
        categoryName: "Salary",
      }),
      tx({
        amount: 500,
        type: TransactionType.RECEIVABLE,
        status: TransactionStatus.PLANNED,
        categoryId: "salary",
        categoryName: "Salary",
      }),
      tx({
        amount: 200,
        type: TransactionType.RECEIVABLE,
        status: TransactionStatus.OVERDUE,
        categoryId: "bonus",
        categoryName: "Bonus",
      }),
      tx({ amount: 100, status: TransactionStatus.PAID }),
      tx({ amount: 40.5, status: TransactionStatus.PLANNED }),
      tx({
        amount: 10,
        status: TransactionStatus.OVERDUE,
        categoryId: "c2",
        categoryName: "Bills",
        categoryColor: "#f00",
      }),
    ]);

    expect(totals.totalIncome).toBe(3700);
    expect(totals.totalExpenses).toBe(150.5);
    expect(totals.plannedVsRealized).toEqual({
      plannedExpenses: 40.5,
      realizedExpenses: 100,
      plannedIncome: 500,
      realizedIncome: 3000,
      overdueExpenses: 10,
      overdueIncome: 200,
    });
    expect(totals.expensesByCategory).toEqual([
      { categoryId: "c1", categoryName: "Food", color: null, total: 140.5 },
      { categoryId: "c2", categoryName: "Bills", color: "#f00", total: 10 },
    ]);
    expect(totals.receivablesByCategory).toEqual([
      { categoryId: "salary", categoryName: "Salary", color: null, total: 3500 },
      { categoryId: "bonus", categoryName: "Bonus", color: null, total: 200 },
    ]);
  });

  it("does not count a PAID status as realized income, nor RECEIVED as a realized expense", () => {
    const totals = aggregateTransactions([
      tx({ amount: 10, type: TransactionType.RECEIVABLE, status: TransactionStatus.PAID }),
      tx({ amount: 20, status: TransactionStatus.RECEIVED }),
    ]);
    expect(totals.totalIncome).toBe(10);
    expect(totals.plannedVsRealized.realizedIncome).toBe(0);
    expect(totals.totalExpenses).toBe(20);
    expect(totals.plannedVsRealized.realizedExpenses).toBe(0);
  });

  it("keeps exact sums, leaving the rounding to the caller", () => {
    const totals = aggregateTransactions([tx({ amount: 0.1 }), tx({ amount: 0.2 })]);
    expect(totals.totalExpenses).toBe(0.1 + 0.2);
  });

  it("returns zeros and empty breakdowns without rows", () => {
    expect(aggregateTransactions([])).toEqual({
      totalIncome: 0,
      totalExpenses: 0,
      plannedVsRealized: {
        plannedExpenses: 0,
        realizedExpenses: 0,
        plannedIncome: 0,
        realizedIncome: 0,
        overdueExpenses: 0,
        overdueIncome: 0,
      },
      expensesByCategory: [],
      receivablesByCategory: [],
    });
  });
});

describe("budgetGroupActuals", () => {
  const expensesByCategory = [
    { categoryId: "c1", categoryName: "Food", color: null, total: 100.004 },
    { categoryId: "c2", categoryName: "Bills", color: null, total: 50 },
    { categoryId: "c3", categoryName: "Fun", color: null, total: 7 },
  ];

  it("sums the assigned categories of a CATEGORIES group, rounded to cents", () => {
    const [item] = budgetGroupActuals(
      [group({ id: "g1", name: "Essentials", monthlyTarget: 500, categoryIds: ["c1", "c2"] })],
      { expensesByCategory, totalIncome: 0, ...noBudgetInputs },
    );
    expect(item).toEqual({
      budgetGroupId: "g1",
      name: "Essentials",
      icon: null,
      color: null,
      monthlyTarget: 500,
      actual: 150,
      sourceType: "CATEGORIES",
    });
  });

  it("takes INVESTMENTS and FUND_DEPOSITS actuals from the money put into their assigned items", () => {
    const items = budgetGroupActuals(
      [
        group({ id: "inv", sourceType: "INVESTMENTS", monthlyTarget: 1000 }),
        group({ id: "goal", sourceType: "FUND_DEPOSITS", monthlyTarget: 300 }),
        group({ id: "other", sourceType: "INVESTMENTS" }),
      ],
      {
        expensesByCategory,
        totalIncome: 0,
        investedByBudget: [{ budgetGroupId: "inv", amount: 800 }],
        depositedByBudget: [{ budgetGroupId: "goal", amount: 250.5 }],
        targetOverrides: [],
      },
    );
    expect(items.map((i) => i.actual)).toEqual([800, 250.5, 0]);
  });

  it("prefers the month override, then the share of income, then the standing target", () => {
    const items = budgetGroupActuals(
      [
        group({ id: "overridden", monthlyTarget: 500 }),
        group({ id: "share", sourceType: "INVESTMENTS", monthlyTarget: 400, incomePct: 20 }),
        group({ id: "standing", monthlyTarget: 300 }),
      ],
      {
        expensesByCategory: [],
        totalIncome: 5000,
        ...noBudgetInputs,
        targetOverrides: [{ budgetGroupId: "overridden", amount: 650 }],
      },
    );
    expect(items.map((i) => i.monthlyTarget)).toEqual([650, 1000, 300]);
  });

  it("returns nothing without groups", () => {
    expect(
      budgetGroupActuals([], { expensesByCategory, totalIncome: 0, ...noBudgetInputs }),
    ).toEqual([]);
  });
});
