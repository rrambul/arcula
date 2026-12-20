import { describe, expect, it } from "vitest";
import { TransactionStatus, TransactionType } from "@arcula/shared-types";
import {
  selectBillReminders,
  selectBudgetAlerts,
  selectBudgetWarnings,
  selectCardReminders,
  selectGoalReminders,
  selectIncomeReminders,
  selectMonthlyDigest,
  selectSpendingAlerts,
} from "./reminders";
import {
  makeBudgetGroupSummary,
  makeCreditCard,
  makeFund,
  makeMonthlySummary,
  makeTransaction,
} from "../test-utils";

const NOW = new Date("2026-06-10T12:00:00.000Z");
const addDays = (n: number) => new Date(NOW.getTime() + n * 86400000);

describe("selectBillReminders", () => {
  it("includes overdue expenses, firing immediately, named in the title", () => {
    const tx = makeTransaction({
      type: TransactionType.EXPENSE,
      status: TransactionStatus.OVERDUE,
      date: addDays(-5),
      title: "Rent",
      amount: 100,
    });
    const [r] = selectBillReminders([tx], NOW);
    expect(r?.id).toBe(`bill-${tx.id}`);
    expect(r?.title).toContain("Rent");
    expect(r?.title).toContain("overdue");
    expect(r?.body).toContain("100");
    expect(r?.date).toEqual(NOW);
  });

  it("names the bill and its due timing in the title", () => {
    const tx = makeTransaction({
      status: TransactionStatus.PLANNED,
      date: addDays(2),
      title: "Internet",
      amount: 80,
    });
    const [r] = selectBillReminders([tx], NOW);
    expect(r?.title).toContain("Internet");
    expect(r?.title).toContain("2 days");
    expect(r?.body).toContain("80");
  });

  it("includes bills due within the next 7 days", () => {
    const tx = makeTransaction({
      status: TransactionStatus.PLANNED,
      date: addDays(6),
      title: "Phone",
    });
    const [r] = selectBillReminders([tx], NOW);
    expect(r?.title).toContain("Phone");
  });

  it("excludes far-future, paid, and non-expense transactions", () => {
    const far = makeTransaction({ status: TransactionStatus.PLANNED, date: addDays(30) });
    const paid = makeTransaction({ status: TransactionStatus.PAID, date: addDays(1) });
    const income = makeTransaction({
      type: TransactionType.RECEIVABLE,
      status: TransactionStatus.PLANNED,
      date: addDays(1),
    });
    expect(selectBillReminders([far, paid, income], NOW)).toEqual([]);
  });
});

describe("selectBudgetAlerts", () => {
  it("alerts on groups over target", () => {
    const over = makeBudgetGroupSummary({ name: "Food", monthlyTarget: 500, actual: 700 });
    const under = makeBudgetGroupSummary({ monthlyTarget: 500, actual: 200 });
    const alerts = selectBudgetAlerts([over, under], NOW);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]?.id).toBe(`budget-${over.budgetGroupId}`);
    expect(alerts[0]?.body).toContain("Food");
  });

  it("ignores zero-target groups", () => {
    expect(
      selectBudgetAlerts([makeBudgetGroupSummary({ monthlyTarget: 0, actual: 100 })], NOW),
    ).toEqual([]);
  });
});

describe("selectBudgetWarnings", () => {
  it("warns on groups at 80-100% of target", () => {
    const near = makeBudgetGroupSummary({ name: "Lifestyle", monthlyTarget: 1000, actual: 850 });
    const warnings = selectBudgetWarnings([near], NOW);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.id).toBe(`budget-warn-${near.budgetGroupId}`);
    expect(warnings[0]?.body).toContain("85%");
  });

  it("ignores groups that are under the threshold or already over", () => {
    const under = makeBudgetGroupSummary({ monthlyTarget: 1000, actual: 500 });
    const over = makeBudgetGroupSummary({ monthlyTarget: 1000, actual: 1100 });
    expect(selectBudgetWarnings([under, over], NOW)).toEqual([]);
  });
});

describe("selectIncomeReminders", () => {
  it("reminds about planned income within the window", () => {
    const tx = makeTransaction({
      type: TransactionType.RECEIVABLE,
      status: TransactionStatus.PLANNED,
      date: addDays(1),
      title: "Salary",
    });
    const [r] = selectIncomeReminders([tx], NOW);
    expect(r?.id).toBe(`income-${tx.id}`);
    expect(r?.title).toBe("Expected income");
    expect(r?.body).toContain("Salary");
  });

  it("excludes expenses and far-future receivables", () => {
    const expense = makeTransaction({ status: TransactionStatus.PLANNED, date: addDays(1) });
    const far = makeTransaction({
      type: TransactionType.RECEIVABLE,
      status: TransactionStatus.PLANNED,
      date: addDays(30),
    });
    expect(selectIncomeReminders([expense, far], NOW)).toEqual([]);
  });
});

describe("selectGoalReminders", () => {
  it("celebrates a reached goal", () => {
    const fund = makeFund({ name: "Emergency", amount: 1000, targetAmount: 1000 });
    const [r] = selectGoalReminders([fund], NOW);
    expect(r?.id).toBe(`goal-reached-${fund.id}`);
    expect(r?.title).toContain("Goal reached");
  });

  it("nudges a goal whose deadline is approaching", () => {
    const fund = makeFund({
      name: "Vacation",
      amount: 500,
      targetAmount: 1000,
      deadline: addDays(3),
    });
    const [r] = selectGoalReminders([fund], NOW);
    expect(r?.id).toBe(`goal-deadline-${fund.id}`);
    expect(r?.body).toContain("Vacation");
  });

  it("ignores funds without a target", () => {
    expect(selectGoalReminders([makeFund({ targetAmount: null })], NOW)).toEqual([]);
  });
});

describe("selectCardReminders", () => {
  it("reminds when a card payment is due within the window", () => {
    const card = makeCreditCard({ name: "Nubank", dueDay: 12 });
    const [r] = selectCardReminders([card], NOW);
    expect(r?.id).toBe(`card-${card.id}`);
    expect(r?.body).toContain("Nubank");
    expect(r?.body).toContain("due");
  });

  it("ignores cards whose due date is outside the window", () => {
    expect(selectCardReminders([makeCreditCard({ dueDay: 25 })], NOW)).toEqual([]);
  });
});

describe("selectMonthlyDigest", () => {
  it("schedules an end-of-month digest for the current month", () => {
    const summary = makeMonthlySummary({
      month: "2026-06",
      totalIncome: 5000,
      totalExpenses: 3000,
      balance: 2000,
    });
    const [r] = selectMonthlyDigest(summary, NOW);
    expect(r?.id).toBe("digest-2026-06");
    expect(r?.body).toContain("Income");
    expect(r?.date.getMonth()).toBe(5); // June
    expect(r?.date.getDate()).toBe(30);
  });

  it("skips empty and past months", () => {
    const empty = makeMonthlySummary({ month: "2026-06", totalIncome: 0, totalExpenses: 0 });
    const past = makeMonthlySummary({ month: "2026-05", totalIncome: 1000 });
    expect(selectMonthlyDigest(empty, NOW)).toEqual([]);
    expect(selectMonthlyDigest(past, NOW)).toEqual([]);
  });
});

describe("selectSpendingAlerts", () => {
  it("alerts when the current month is in the red", () => {
    const summary = makeMonthlySummary({ month: "2026-06", balance: -500 });
    const [r] = selectSpendingAlerts(summary, NOW);
    expect(r?.id).toBe("balance-2026-06");
    expect(r?.body).toContain("red");
  });

  it("does not alert when balance is non-negative or for another month", () => {
    expect(
      selectSpendingAlerts(makeMonthlySummary({ month: "2026-06", balance: 100 }), NOW),
    ).toEqual([]);
    expect(
      selectSpendingAlerts(makeMonthlySummary({ month: "2026-05", balance: -500 }), NOW),
    ).toEqual([]);
  });
});
