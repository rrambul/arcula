import { describe, it, expect } from "vitest";
import { TransactionType, type ImportRow } from "@arcula/shared-types";
import {
  importedMonths,
  includedTotals,
  missingCategoryIds,
  normalizeTitle,
  rowsSpanYears,
  similarRowIds,
  isCsvFile,
  reviewDateLabel,
  reviewAmountClass,
  type EditableRow,
} from "./import-rows";

const row = (over: Partial<ImportRow> = {}): ImportRow => ({
  id: "r1",
  date: "2026-10-05",
  title: "Market",
  description: null,
  amount: 50,
  type: TransactionType.EXPENSE,
  suggestedCategoryId: "food",
  suggestedCategoryName: "Food",
  installment: null,
  duplicate: false,
  ...over,
});

function editable(over: Partial<EditableRow> = {}): EditableRow {
  return { ...row(), include: true, categoryId: "food", expand: false, ...over };
}

describe("review helpers", () => {
  it("lists the included rows still missing a category, in order", () => {
    const rows = [
      editable({ id: "a", categoryId: "" }),
      editable({ id: "b" }),
      editable({ id: "c", categoryId: "", include: false }),
      editable({ id: "d", categoryId: "" }),
    ];
    expect(missingCategoryIds(rows)).toEqual(["a", "d"]);
  });

  it("normalizes a title to the words that repeat between purchases", () => {
    expect(normalizeTitle("UBER *TRIP 8812")).toBe("uber trip");
    expect(normalizeTitle("UBER *TRIP 1A2B")).toBe(normalizeTitle("Uber *Trip 9F3C"));
    expect(normalizeTitle("Padaria São João")).toBe("padaria sao joao");
    expect(normalizeTitle("1234")).toBe("");
  });

  it("finds the same-type included rows with the same title and another category", () => {
    const rows = [
      editable({ id: "a", title: "UBER *TRIP", categoryId: "transport" }),
      editable({ id: "b", title: "Uber Trip", categoryId: "" }),
      editable({ id: "c", title: "uber trip", categoryId: "transport" }),
      editable({ id: "d", title: "UBER TRIP", type: TransactionType.RECEIVABLE, categoryId: "" }),
      editable({ id: "e", title: "UBER TRIP", categoryId: "", include: false }),
    ];
    expect(similarRowIds(rows, "a")).toEqual(["b"]);
    expect(similarRowIds(rows, "b")).toEqual([]);
    expect(similarRowIds(rows, "missing")).toEqual([]);
  });

  it("sums the included expenses and income to the cent", () => {
    const rows = [
      editable({ amount: 0.1 }),
      editable({ id: "b", amount: 0.2 }),
      editable({ id: "c", amount: 1500, type: TransactionType.RECEIVABLE }),
      editable({ id: "d", amount: 99, include: false }),
    ];
    expect(includedTotals(rows)).toEqual({ count: 3, expenses: 0.3, income: 1500 });
  });

  it("lists the included rows' months, oldest first, in UTC", () => {
    const rows = [
      editable({ date: "2026-11-30" }),
      editable({ id: "b", date: "2026-10-01" }),
      editable({ id: "c", date: "2026-11-01" }),
      editable({ id: "d", date: "2026-09-15", include: false }),
    ];
    expect(importedMonths(rows)).toEqual(["2026-10", "2026-11"]);
  });

  it("tells when the rows cross a year", () => {
    expect(rowsSpanYears([{ date: "2026-01-02" }, { date: "2026-12-30" }])).toBe(false);
    expect(rowsSpanYears([{ date: "2025-12-30" }, { date: "2026-01-02" }])).toBe(true);
  });
});

describe("isCsvFile", () => {
  it("accepts a .csv name in any case or a text/csv type", () => {
    expect(isCsvFile({ name: "extrato.CSV", type: "" })).toBe(true);
    expect(isCsvFile({ name: "export", type: "text/csv" })).toBe(true);
    expect(isCsvFile({ name: "fatura.pdf", type: "application/pdf" })).toBe(false);
  });
});

describe("reviewDateLabel", () => {
  it("shows day and short month in the UI's language, in UTC", () => {
    expect(reviewDateLabel("2026-11-01", "pt-BR", false)).toBe("01 nov");
    expect(reviewDateLabel("2026-11-01", "en", false)).toBe("Nov 01");
  });

  it("adds the year when asked", () => {
    expect(reviewDateLabel("2025-12-30", "en", true)).toBe("Dec 30, 2025");
    expect(reviewDateLabel("2025-12-30", "pt-BR", true)).toBe("30 de dez. de 2025");
  });

  it("keeps a malformed date as it came", () => {
    expect(reviewDateLabel("soon", "en", false)).toBe("soon");
  });
});

describe("reviewAmountClass", () => {
  it("greens included income, leaves expenses plain and strikes rows left out", () => {
    expect(reviewAmountClass({ include: true, type: TransactionType.RECEIVABLE })).toContain(
      "text-series-income",
    );
    expect(reviewAmountClass({ include: true, type: TransactionType.EXPENSE })).toBe("");
    expect(reviewAmountClass({ include: false, type: TransactionType.RECEIVABLE })).toContain(
      "line-through",
    );
  });
});
