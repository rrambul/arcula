import { describe, it, expect } from "vitest";
import { RecurrenceFrequency, TransactionStatus, TransactionType } from "@arcula/shared-types";
import { makeTransaction } from "@/test-utils";
import {
  MAX_RECEIPT_BYTES,
  buildTransactionPayload,
  categoryToPrefill,
  checkReceiptFile,
  defaultFormDate,
  defaultStatus,
  emptyFormValues,
  formStatusOptions,
  parseLastCategories,
  receiptFoundAnything,
  rememberCategory,
  transactionToFormValues,
} from "./transaction-form";

// Mid-afternoon local time, so the local day and the UTC day agree.
const NOW = new Date(2026, 5, 10, 15, 0);

describe("checkReceiptFile", () => {
  it("accepts a supported image within the limit and keeps its media type", () => {
    expect(checkReceiptFile({ type: "image/webp", size: 10 })).toEqual({
      ok: true,
      mediaType: "image/webp",
    });
  });

  it("accepts an image of exactly the limit", () => {
    expect(checkReceiptFile({ type: "image/png", size: MAX_RECEIPT_BYTES })).toEqual({
      ok: true,
      mediaType: "image/png",
    });
  });

  it("rejects an image over the limit", () => {
    expect(checkReceiptFile({ type: "image/png", size: MAX_RECEIPT_BYTES + 1 })).toEqual({
      ok: false,
      error: "tooLarge",
    });
  });

  it("rejects an unsupported type before looking at the size", () => {
    expect(checkReceiptFile({ type: "application/pdf", size: MAX_RECEIPT_BYTES + 1 })).toEqual({
      ok: false,
      error: "unsupportedType",
    });
    expect(checkReceiptFile({ type: "image/heic", size: 1 })).toEqual({
      ok: false,
      error: "unsupportedType",
    });
  });

  it("caps receipts at 5 MB", () => {
    expect(MAX_RECEIPT_BYTES).toBe(5 * 1024 * 1024);
  });
});

describe("receiptFoundAnything", () => {
  const empty = {
    merchant: null,
    amount: null,
    date: null,
    suggestedCategoryId: null,
    suggestedCategoryName: null,
  };

  it("is false when nothing was read", () => {
    expect(receiptFoundAnything(empty)).toBe(false);
  });

  it("counts a zero amount as found", () => {
    expect(receiptFoundAnything({ ...empty, amount: 0 })).toBe(true);
  });

  it("is true for any single field", () => {
    expect(receiptFoundAnything({ ...empty, merchant: "Uber" })).toBe(true);
    expect(receiptFoundAnything({ ...empty, date: "2026-06-01" })).toBe(true);
    expect(receiptFoundAnything({ ...empty, suggestedCategoryId: "c1" })).toBe(true);
  });
});

describe("defaultFormDate", () => {
  const now = new Date(2026, 11, 15, 22, 30); // 15 Dec 2026, 22:30 local

  it("starts today while the current month is viewed", () => {
    expect(defaultFormDate("2026-12", now)).toBe("2026-12-15");
  });

  it("starts on the 1st of any other month", () => {
    expect(defaultFormDate("2026-06", now)).toBe("2026-06-01");
    expect(defaultFormDate("2027-01", now)).toBe("2027-01-01");
  });

  it("falls back to today as YYYY-MM-DD", () => {
    expect(defaultFormDate(undefined, now)).toBe("2026-12-15");
    expect(defaultFormDate(undefined)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("defaultStatus", () => {
  it("marks an expense dated today or earlier as paid", () => {
    expect(defaultStatus(TransactionType.EXPENSE, new Date("2026-06-10"), NOW)).toBe(
      TransactionStatus.PAID,
    );
    expect(defaultStatus(TransactionType.EXPENSE, new Date("2026-05-31"), NOW)).toBe(
      TransactionStatus.PAID,
    );
  });

  it("marks income dated today or earlier as received", () => {
    expect(defaultStatus(TransactionType.RECEIVABLE, new Date("2026-06-10"), NOW)).toBe(
      TransactionStatus.RECEIVED,
    );
  });

  it("keeps a later date planned, for either type", () => {
    expect(defaultStatus(TransactionType.EXPENSE, new Date("2026-06-11"), NOW)).toBe(
      TransactionStatus.PLANNED,
    );
    expect(defaultStatus(TransactionType.RECEIVABLE, new Date("2026-07-01"), NOW)).toBe(
      TransactionStatus.PLANNED,
    );
  });

  it("compares with the local day, not the UTC one", () => {
    // 23:30 on the 10th in Brazil is already the 11th in UTC; the 11th is still tomorrow.
    const lateEvening = new Date(2026, 5, 10, 23, 30);
    expect(defaultStatus(TransactionType.EXPENSE, new Date("2026-06-11"), lateEvening)).toBe(
      TransactionStatus.PLANNED,
    );
  });

  it("keeps an invalid date planned", () => {
    expect(defaultStatus(TransactionType.EXPENSE, new Date(Number.NaN), NOW)).toBe(
      TransactionStatus.PLANNED,
    );
  });
});

describe("formStatusOptions", () => {
  it("offers planned and the type's done status, never overdue", () => {
    expect(formStatusOptions(TransactionType.EXPENSE)).toEqual([
      TransactionStatus.PLANNED,
      TransactionStatus.PAID,
    ]);
    expect(formStatusOptions(TransactionType.RECEIVABLE, TransactionStatus.PLANNED)).toEqual([
      TransactionStatus.PLANNED,
      TransactionStatus.RECEIVED,
    ]);
  });

  it("keeps overdue for a row that already is", () => {
    expect(formStatusOptions(TransactionType.EXPENSE, TransactionStatus.OVERDUE)).toEqual([
      TransactionStatus.PLANNED,
      TransactionStatus.PAID,
      TransactionStatus.OVERDUE,
    ]);
  });
});

describe("last categories", () => {
  const food = "11111111-1111-1111-1111-111111111111";
  const salary = "22222222-2222-2222-2222-222222222222";

  it("parses stored ids per type and drops anything else", () => {
    expect(parseLastCategories(JSON.stringify({ EXPENSE: food, RECEIVABLE: salary }))).toEqual({
      EXPENSE: food,
      RECEIVABLE: salary,
    });
    expect(
      parseLastCategories(JSON.stringify({ EXPENSE: food, OTHER: "x", RECEIVABLE: 3 })),
    ).toEqual({ EXPENSE: food });
  });

  it("rejects what is not an object of ids", () => {
    expect(parseLastCategories("not json")).toBeUndefined();
    expect(parseLastCategories("null")).toBeUndefined();
    expect(parseLastCategories("[]")).toBeUndefined();
    expect(parseLastCategories('"food"')).toBeUndefined();
  });

  it("remembers a category per type without touching the other", () => {
    expect(rememberCategory({ RECEIVABLE: salary }, TransactionType.EXPENSE, food)).toEqual({
      EXPENSE: food,
      RECEIVABLE: salary,
    });
  });

  it("prefills the last category of the type while it still exists", () => {
    const last = { EXPENSE: food };
    expect(categoryToPrefill(last, TransactionType.EXPENSE, [{ id: food }], "")).toBe(food);
    // Deleted since, or never used for this type: nothing to prefill.
    expect(categoryToPrefill(last, TransactionType.EXPENSE, [{ id: salary }], "")).toBeNull();
    expect(categoryToPrefill(last, TransactionType.RECEIVABLE, [{ id: food }], "")).toBeNull();
  });

  it("leaves a category of the type already chosen, but replaces one of the other type", () => {
    const last = { RECEIVABLE: salary };
    const income = [{ id: salary }, { id: "other-income" }];
    expect(categoryToPrefill(last, TransactionType.RECEIVABLE, income, "other-income")).toBeNull();
    expect(categoryToPrefill(last, TransactionType.RECEIVABLE, income, food)).toBe(salary);
  });
});

describe("emptyFormValues", () => {
  it("defaults to an expense on the given date, planned when the date is later", () => {
    const values = emptyFormValues(undefined, "2026-06-11", undefined, NOW);
    expect(values).toMatchObject({
      title: "",
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PLANNED,
      categoryId: "",
      recurrenceFrequency: null,
    });
    expect(values.date).toEqual(new Date("2026-06-11"));
    // Blank, not a 0 to delete first.
    expect(values.amount).toBeNaN();
  });

  it("starts done when the date is today or earlier", () => {
    expect(emptyFormValues(undefined, "2026-06-10", undefined, NOW).status).toBe(
      TransactionStatus.PAID,
    );
    expect(emptyFormValues(TransactionType.RECEIVABLE, "2026-06-01", undefined, NOW).status).toBe(
      TransactionStatus.RECEIVED,
    );
  });

  it("follows the prefill's date when it has no status", () => {
    expect(emptyFormValues(undefined, "2026-06-01", { date: "2026-08-01" }, NOW).status).toBe(
      TransactionStatus.PLANNED,
    );
  });

  it("uses the given type", () => {
    expect(emptyFormValues(TransactionType.RECEIVABLE, "2026-06-01").type).toBe(
      TransactionType.RECEIVABLE,
    );
  });

  it("starts from a prefill: title, amount, day and status, whatever the date", () => {
    const values = emptyFormValues(
      undefined,
      "2026-06-01",
      {
        title: "New phone",
        amount: 2300,
        date: "2026-12-15",
        status: TransactionStatus.PAID,
      },
      NOW,
    );
    expect(values).toMatchObject({
      title: "New phone",
      amount: 2300,
      status: TransactionStatus.PAID,
      type: TransactionType.EXPENSE,
    });
    expect(values.date).toEqual(new Date("2026-12-15"));
  });

  it("starts a monthly series when the prefill asks for a recurring one", () => {
    const values = emptyFormValues(TransactionType.RECEIVABLE, "2026-06-01", {
      recurring: true,
    });
    expect(values.recurrenceFrequency).toBe(RecurrenceFrequency.MONTHLY);
    expect(values.type).toBe(TransactionType.RECEIVABLE);
  });
});

describe("transactionToFormValues", () => {
  it("copies the transaction's fields and never pre-fills the series end date", () => {
    const tx = makeTransaction({
      title: "Rent",
      amount: 1200,
      date: "2026-06-05",
      recurrenceFrequency: RecurrenceFrequency.MONTHLY,
    });
    const values = transactionToFormValues(tx);
    expect(values).toMatchObject({
      title: "Rent",
      amount: 1200,
      type: tx.type,
      status: tx.status,
      categoryId: tx.categoryId,
      recurrenceFrequency: RecurrenceFrequency.MONTHLY,
      recurrenceEndDate: null,
    });
    expect(values.date).toEqual(new Date("2026-06-05"));
  });
});

describe("buildTransactionPayload", () => {
  const data = {
    ...emptyFormValues(undefined, "2026-06-01"),
    recurrenceEndDate: new Date("2026-12-01"),
    recurrenceFrequency: RecurrenceFrequency.YEARLY,
  };

  it("clears the recurrence fields of a one-time transaction", () => {
    const payload = buildTransactionPayload(data, "a, b", false);
    expect(payload.recurrenceEndDate).toBeNull();
    expect(payload.recurrenceFrequency).toBeNull();
    expect(payload.tags).toEqual(["a", "b"]);
  });

  it("keeps the recurrence fields of a repeating transaction", () => {
    const payload = buildTransactionPayload(data, "", true);
    expect(payload.recurrenceEndDate).toEqual(new Date("2026-12-01"));
    expect(payload.recurrenceFrequency).toBe(RecurrenceFrequency.YEARLY);
    expect(payload.tags).toEqual([]);
  });

  it("repeats monthly when no frequency was picked", () => {
    const payload = buildTransactionPayload({ ...data, recurrenceFrequency: null }, "", true);
    expect(payload.recurrenceFrequency).toBe(RecurrenceFrequency.MONTHLY);
  });
});
