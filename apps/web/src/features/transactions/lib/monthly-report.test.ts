import { describe, it, expect } from "vitest";
import {
  expensesByCategory,
  pdfMoney,
  pdfSafeText,
  summarizeReport,
  type MonthlyReportRow,
} from "./monthly-report";

function row(overrides: Partial<MonthlyReportRow>): MonthlyReportRow {
  return {
    date: "01/12/2026",
    title: "Row",
    category: "Food",
    type: "Expense",
    status: "Planned",
    amount: 100,
    kind: "expense",
    settled: false,
    overdue: false,
    linked: false,
    ...overrides,
  };
}

describe("summarizeReport", () => {
  it("adds income and expenses, what has happened, what is late and what was saved", () => {
    const totals = summarizeReport([
      row({ kind: "income", amount: 5000, settled: true }),
      row({ kind: "income", amount: 300, overdue: true }),
      row({ amount: 1200.1, settled: true }),
      row({ amount: 80.2, overdue: true }),
      row({ amount: 500, settled: true, linked: true }),
      row({ amount: 19.9 }),
    ]);
    expect(totals).toEqual({
      income: 5300,
      expenses: 1800.2,
      balance: 3499.8,
      receivedIncome: 5000,
      paidExpenses: 1700.1,
      realizedBalance: 3299.9,
      overdueExpenses: 80.2,
      overdueExpenseCount: 1,
      overdueIncome: 300,
      overdueIncomeCount: 1,
      savedExpenses: 500,
    });
  });

  it("is all zeros for an empty month", () => {
    expect(summarizeReport([]).balance).toBe(0);
  });
});

describe("expensesByCategory", () => {
  it("lists expense categories largest first, with their share, ignoring income", () => {
    const lines = expensesByCategory(
      [
        row({ category: "Home", amount: 300 }),
        row({ category: "Food", amount: 100 }),
        row({ category: "Home", amount: 100 }),
        row({ category: "Salary", amount: 9000, kind: "income" }),
      ],
      "Others",
    );
    expect(lines).toEqual([
      { name: "Home", amount: 400, share: 0.8 },
      { name: "Food", amount: 100, share: 0.2 },
    ]);
  });

  it("folds the categories past the limit into one Others line", () => {
    const rows = ["A", "B", "C", "D"].map((c, i) => row({ category: c, amount: 40 - i * 10 }));
    expect(expensesByCategory(rows, "Others", 2).map((l) => [l.name, l.amount])).toEqual([
      ["A", 40],
      ["B", 30],
      ["Others", 30],
    ]);
  });

  it("keeps a single extra category by name instead of an Others line of one", () => {
    const rows = ["A", "B", "C"].map((c) => row({ category: c }));
    expect(expensesByCategory(rows, "Others", 2).map((l) => l.name)).toEqual(["A", "B", "C"]);
  });

  it("is empty when the month has no expenses", () => {
    expect(expensesByCategory([row({ kind: "income" })], "Others")).toEqual([]);
  });
});

describe("pdfSafeText", () => {
  it("keeps Portuguese accents and typographic marks", () => {
    expect(pdfSafeText("Pão de Açúcar – “Natal” …")).toBe("Pão de Açúcar – “Natal” …");
  });

  it("drops what the PDF font cannot draw and tidies the spaces", () => {
    expect(pdfSafeText("🎁 Presentes 🎄  中文 ok")).toBe("Presentes ok");
    expect(pdfSafeText("a\tb\nc")).toBe("a b c");
  });

  it("writes the typographic minus as a hyphen-minus, which the font can draw", () => {
    expect(pdfSafeText("So far: \u2212R$ 50,00")).toBe("So far: -R$ 50,00");
  });
});

describe("pdfMoney", () => {
  it("formats a negative amount with a hyphen-minus and a positive one bare", () => {
    expect(pdfMoney(-80)).toBe("-R$\u00a080,00");
    expect(pdfMoney(80)).toBe("R$\u00a080,00");
  });
});
