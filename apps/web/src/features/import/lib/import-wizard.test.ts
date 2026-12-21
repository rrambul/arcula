import { describe, it, expect } from "vitest";
import { TransactionType, type ImportRow } from "@arcula/shared-types";
import {
  INITIAL_IMPORT_WIZARD,
  TARGET_NEW,
  importWizardReducer,
  type ImportWizardState,
} from "./import-wizard";
import type { EditableRow } from "./import-rows";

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

function editable(over: Partial<EditableRow> = {}): EditableRow {
  return { ...row(), include: true, categoryId: "food", expand: false, ...over };
}
