import { describe, it, expect } from "vitest";
import { TransactionStatus, TransactionType, type ImportRow } from "@arcula/shared-types";
import {
  INITIAL_IMPORT_WIZARD,
  TARGET_NEW,
  importWizardReducer,
  type ImportWizardState,
} from "./import-wizard";
import { buildCommitPayload } from "./import-commit";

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
