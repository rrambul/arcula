import { describe, it, expect } from "vitest";
import { TransactionStatus, TransactionType, type ImportRow } from "@arcula/shared-types";
import {
  INITIAL_IMPORT_WIZARD,
  TARGET_NEW,
  buildCommitPayload,
  importWizardReducer,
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
  type ImportWizardState,
} from "./import-wizard";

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

const reviewing = (over: Partial<ImportWizardState> = {}): ImportWizardState =>
  importWizardReducer(
    { ...INITIAL_IMPORT_WIZARD, ...over },
    {
      type: "previewLoaded",
      preview: { rows: [row(), row({ id: "r2", duplicate: true })], detectedCard: null },
    },
  );

describe("importWizardReducer", () => {
  it("records the file, then its contents", () => {
    let state = importWizardReducer(INITIAL_IMPORT_WIZARD, {
      type: "fileSelected",
      fileName: "a.csv",
    });
    state = importWizardReducer(state, { type: "csvLoaded", csv: "x,y" });
    expect(state).toMatchObject({ fileName: "a.csv", csv: "x,y", step: "upload" });
  });

  it("moves to review with duplicates left out and the suggested category picked", () => {
    const state = reviewing();
    expect(state.step).toBe("review");
    expect(state.rows.map((r) => [r.id, r.include, r.categoryId, r.expand])).toEqual([
      ["r1", true, "food", false],
      ["r2", false, "food", false],
    ]);
  });

  it("prefills an empty new card from the detected card, keeping what was typed", () => {
    const state = importWizardReducer(
      {
        ...INITIAL_IMPORT_WIZARD,
        target: TARGET_NEW,
        newCard: { ...INITIAL_IMPORT_WIZARD.newCard, brand: "Visa" },
      },
      {
        type: "previewLoaded",
        preview: { rows: [row()], detectedCard: { name: "Nubank", brand: "Master" } },
      },
    );
    expect(state.newCard).toMatchObject({ name: "Nubank", brand: "Visa" });
  });

  it("does not prefill when the import goes to an existing card", () => {
    const state = importWizardReducer(INITIAL_IMPORT_WIZARD, {
      type: "previewLoaded",
      preview: { rows: [row()], detectedCard: { name: "Nubank", brand: null } },
    });
    expect(state.newCard.name).toBe("");
  });

  it("changes one row, and clears its category when its type changes", () => {
    let state = importWizardReducer(reviewing(), {
      type: "rowChanged",
      id: "r2",
      patch: { include: true },
    });
    expect(state.rows[1]!.include).toBe(true);
    expect(state.rows[0]!.include).toBe(true);

    state = importWizardReducer(state, {
      type: "rowChanged",
      id: "r1",
      patch: { type: TransactionType.RECEIVABLE },
    });
    expect(state.rows[0]).toMatchObject({ type: TransactionType.RECEIVABLE, categoryId: "" });
  });

  it("goes back to upload keeping the rows, and resets keeping the card choice", () => {
    const back = importWizardReducer(reviewing({ target: "card-1" }), { type: "backToUpload" });
    expect(back.step).toBe("upload");
    expect(back.rows).toHaveLength(2);

    const done = importWizardReducer(back, {
      type: "imported",
      result: { transactions: 1, installments: 0, months: ["2026-10"] },
    });
    expect(done.result).toEqual({ transactions: 1, installments: 0, months: ["2026-10"] });

    const again = importWizardReducer(done, { type: "reset" });
    expect(again).toEqual({ ...INITIAL_IMPORT_WIZARD, target: "card-1" });
  });

  it("keeps the preview's warnings and whether the AI helped", () => {
    const state = importWizardReducer(INITIAL_IMPORT_WIZARD, {
      type: "previewLoaded",
      preview: { rows: [row()], detectedCard: null, warnings: ["2 skipped"], aiAssisted: false },
    });
    expect(state).toMatchObject({ warnings: ["2 skipped"], aiAssisted: false });
  });

  it("includes or leaves out every row at once", () => {
    const none = importWizardReducer(reviewing(), { type: "allToggled", include: false });
    expect(none.rows.every((r) => !r.include)).toBe(true);
    const all = importWizardReducer(none, { type: "allToggled", include: true });
    expect(all.rows.every((r) => r.include)).toBe(true);
  });

  it("gives a row's category to the included rows like it", () => {
    const state: ImportWizardState = {
      ...INITIAL_IMPORT_WIZARD,
      step: "review",
      rows: [
        editable({ id: "a", title: "UBER *TRIP 123", categoryId: "transport" }),
        editable({ id: "b", title: "Uber *Trip 456", categoryId: "" }),
        editable({ id: "c", title: "UBER *TRIP 789", categoryId: "", include: false }),
        editable({ id: "d", title: "Market", categoryId: "" }),
      ],
    };
    const next = importWizardReducer(state, { type: "categoryAppliedToSimilar", id: "a" });
    expect(next.rows.map((r) => r.categoryId)).toEqual(["transport", "transport", "", ""]);
    // A row with no category has nothing to give.
    expect(importWizardReducer(state, { type: "categoryAppliedToSimilar", id: "d" })).toBe(state);
  });

  it("updates the new card's fields", () => {
    const state = importWizardReducer(INITIAL_IMPORT_WIZARD, {
      type: "newCardChanged",
      patch: { dueDay: "10" },
    });
    expect(state.newCard.dueDay).toBe("10");
  });
});

describe("buildCommitPayload", () => {
  it("refuses with nothing included", () => {
    const state = importWizardReducer(reviewing(), {
      type: "rowChanged",
      id: "r1",
      patch: { include: false },
    });
    expect(buildCommitPayload(state)).toEqual({ ok: false, error: "noRows" });
  });

  it("counts included rows missing a category", () => {
    const state = importWizardReducer(reviewing(), {
      type: "rowChanged",
      id: "r1",
      patch: { categoryId: "" },
    });
    expect(buildCommitPayload(state)).toEqual({ ok: false, error: "needCategory", ids: ["r1"] });
  });

  it("builds paid expenses and received income, expanding installments only when asked", () => {
    const state: ImportWizardState = {
      ...INITIAL_IMPORT_WIZARD,
      target: "card-1",
      rows: [
        {
          ...row({ installment: { number: 2, total: 5 } }),
          include: true,
          categoryId: "food",
          expand: true,
        },
        {
          ...row({
            id: "r2",
            type: TransactionType.RECEIVABLE,
            installment: { number: 1, total: 3 },
          }),
          include: true,
          categoryId: "pay",
          expand: false,
        },
      ],
    };
    const plan = buildCommitPayload(state);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.payload.creditCardId).toBe("card-1");
    expect(
      plan.payload.rows.map((r) => [r.status, r.installmentNumber, r.installmentTotal]),
    ).toEqual([
      [TransactionStatus.PAID, 2, 5],
      [TransactionStatus.RECEIVED, null, null],
    ]);
  });

  it("requires a complete new card and sends it trimmed", () => {
    const base = { ...reviewing(), target: TARGET_NEW };
    expect(
      buildCommitPayload({
        ...base,
        newCard: { name: "Nu", brand: "", creditLimit: "0", closingDay: "1", dueDay: "8" },
      }),
    ).toEqual({ ok: false, error: "newCardIncomplete" });

    const plan = buildCommitPayload({
      ...base,
      newCard: { name: " Nu ", brand: " ", creditLimit: "5000", closingDay: "1", dueDay: "8" },
    });
    expect(plan.ok && plan.payload.newCard).toEqual({
      name: "Nu",
      brand: null,
      creditLimit: 5000,
      closingDay: 1,
      dueDay: 8,
    });
    expect(plan.ok && plan.payload.creditCardId).toBeUndefined();
  });

  it("reads the new card's limit as typed in the locale", () => {
    const base = { ...reviewing(), target: TARGET_NEW };
    const newCard = { name: "Nu", brand: "", closingDay: "1", dueDay: "8" };
    const pt = buildCommitPayload({ ...base, newCard: { ...newCard, creditLimit: "1.500,50" } });
    expect(pt.ok && pt.payload.newCard?.creditLimit).toBe(1500.5);
    const en = buildCommitPayload(
      { ...base, newCard: { ...newCard, creditLimit: "1,500.50" } },
      "en",
    );
    expect(en.ok && en.payload.newCard?.creditLimit).toBe(1500.5);
  });

  it("sends no card for 'no card'", () => {
    const plan = buildCommitPayload(reviewing());
    expect(plan.ok && plan.payload.creditCardId).toBeUndefined();
    expect(plan.ok && plan.payload.newCard).toBeUndefined();
  });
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
      "emerald-700",
    );
    expect(reviewAmountClass({ include: true, type: TransactionType.EXPENSE })).toBe("");
    expect(reviewAmountClass({ include: false, type: TransactionType.RECEIVABLE })).toContain(
      "line-through",
    );
  });
});
