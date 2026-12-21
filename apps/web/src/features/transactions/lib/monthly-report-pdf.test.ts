import { describe, it, expect, vi, beforeEach } from "vitest";

const { doc, jsPDF, autoTable } = vi.hoisted(() => {
  const doc = {
    setFontSize: vi.fn(),
    setFont: vi.fn(),
    text: vi.fn(),
    setTextColor: vi.fn(),
    setFillColor: vi.fn(),
    setDrawColor: vi.fn(),
    setLineWidth: vi.fn(),
    setProperties: vi.fn(),
    setLanguage: vi.fn(),
    getTextWidth: vi.fn((s: string) => s.length * 2),
    splitTextToSize: vi.fn((s: string) => [s]),
    rect: vi.fn(),
    roundedRect: vi.fn(),
    circle: vi.fn(),
    line: vi.fn(),
    getNumberOfPages: vi.fn(() => 2),
    setPage: vi.fn(),
    internal: { pageSize: { getWidth: () => 210, getHeight: () => 297 } },
    save: vi.fn(),
  };
  return {
    doc,
    jsPDF: vi.fn(function () {
      return doc;
    }),
    autoTable: vi.fn(),
  };
});

vi.mock("jspdf", () => ({ jsPDF }));
vi.mock("jspdf-autotable", () => ({ default: autoTable }));

import { downloadMonthlyReportPdf, type MonthlyReportData } from "./monthly-report-pdf";
import { summarizeReport, type MonthlyReportRow } from "./monthly-report";

const labels = {
  title: "Monthly report",
  month: "June 2026",
  rowCount: "2 transactions",
  income: "Income",
  expenses: "Expenses",
  balance: "Projected balance",
  receivedSoFar: "Received: R$ 5.000,00",
  paidSoFar: "Paid: R$ 150,00",
  realizedSoFar: "So far: R$ 4.850,00",
  byCategory: "Expenses by category",
  transactions: "Transactions",
  date: "Date",
  description: "Title",
  category: "Category",
  status: "Status",
  amount: "Amount",
  total: "Projected balance",
  empty: "No transactions this month.",
  generatedAt: "Generated 6/20/26, 2:32 PM",
};

const rows: MonthlyReportRow[] = [
  {
    date: "01/06/2026",
    title: "Groceries 🛒",
    category: "Food",
    type: "Expense",
    status: "Overdue",
    amount: 150,
    kind: "expense",
    settled: false,
    overdue: true,
    linked: false,
  },
  {
    date: "05/06/2026",
    title: "Salary",
    category: "Salary",
    type: "Income",
    status: "Received",
    amount: 5000,
    kind: "income",
    settled: true,
    overdue: false,
    linked: false,
  },
];

function report(overrides: Partial<MonthlyReportData> = {}): MonthlyReportData {
  return {
    month: "2026-06",
    locale: "en",
    rows,
    totals: summarizeReport(rows),
    categories: [{ name: "Food", amount: 150, share: 1 }],
    labels,
    ...overrides,
  };
}

type TableArg = {
  head: unknown[][];
  body: unknown[][];
  foot?: unknown[][];
  columnStyles: Record<number, { cellWidth?: number }>;
};
const tableArg = () => autoTable.mock.calls[0]![1] as TableArg;
const printed = () => doc.text.mock.calls.map((c) => c[0] as string | string[]).flat();

beforeEach(() => vi.clearAllMocks());

describe("downloadMonthlyReportPdf", () => {
  it("titles the document and the page with the month, and saves under the given name", () => {
    downloadMonthlyReportPdf(report({ fileName: "arcula-report-2026-06.pdf" }));

    expect(doc.setProperties).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Monthly report · June 2026", author: "Arcula" }),
    );
    expect(doc.setLanguage).toHaveBeenCalledWith("en");
    expect(printed()).toContain("June 2026");
    expect(printed()).toContain("Arcula");
    expect(doc.save).toHaveBeenCalledWith("arcula-report-2026-06.pdf");
  });

  it("falls back to a month-stamped file name", () => {
    downloadMonthlyReportPdf(report());
    expect(doc.save).toHaveBeenCalledWith("arcula-report-2026-06.pdf");
  });

  it("signs expenses, marks overdue rows, totals the ledger and fixes the column widths", () => {
    downloadMonthlyReportPdf(report());

    const { head, body, foot, columnStyles } = tableArg();
    expect(head[0]).toHaveLength(5);
    const [expense, income] = body;
    expect(expense![1]).toBe("Groceries");
    expect(expense![3]).toMatchObject({ content: "Overdue", styles: { textColor: [138, 28, 22] } });
    expect((expense![4] as { content: string }).content).toMatch(/^-R\$/);
    expect(income![4]).toMatchObject({ styles: { textColor: [17, 122, 70] } });
    expect((income![4] as { content: string }).content).toMatch(/^R\$/);
    expect(foot?.[0]?.[0]).toMatchObject({ content: "Projected balance", colSpan: 4 });
    expect(columnStyles[4]?.cellWidth).toBeGreaterThan(0);
  });

  it("prints the overdue and saved notes and the categories when given", () => {
    downloadMonthlyReportPdf(
      report({
        labels: { ...labels, overdueNote: "Overdue bills: R$ 150,00", savedNote: "Saved" },
      }),
    );
    expect(printed()).toEqual(
      expect.arrayContaining(["Overdue bills: R$ 150,00", "Saved", "Expenses by category", "Food"]),
    );
  });

  it("names the report on every page's footer", () => {
    downloadMonthlyReportPdf(report());
    const footers = printed().filter((s) => s.includes("Generated 6/20/26"));
    expect(footers).toHaveLength(2);
    expect(footers[0]).toContain("June 2026");
    expect(printed()).toContain("2 / 2");
  });

  it("says so when the month has no transactions, without a total row", () => {
    downloadMonthlyReportPdf(
      report({ rows: [], totals: summarizeReport([]), categories: [], labels }),
    );
    const { body, foot } = tableArg();
    expect(body).toEqual([[expect.objectContaining({ content: "No transactions this month." })]]);
    expect(foot).toBeUndefined();
    expect(printed()).not.toContain("Expenses by category");
  });
});
