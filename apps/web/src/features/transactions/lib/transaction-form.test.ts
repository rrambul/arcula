import { describe, it, expect } from "vitest";
import { RecurrenceFrequency, TransactionStatus, TransactionType } from "@arcula/shared-types";
import { makeTransaction } from "@/test-utils";
import {
  MAX_RECEIPT_BYTES,
  buildTransactionPayload,
  checkReceiptFile,
  defaultFormDate,
  emptyFormValues,
  receiptFoundAnything,
  transactionToFormValues,
} from "./transaction-form";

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

describe("emptyFormValues", () => {
  it("defaults to a planned expense on the given date", () => {
    const values = emptyFormValues(undefined, "2026-06-01");
    expect(values).toMatchObject({
      title: "",
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PLANNED,
      categoryId: "",
      recurrenceFrequency: null,
    });
    expect(values.date).toEqual(new Date("2026-06-01"));
    // Blank, not a 0 to delete first.
    expect(values.amount).toBeNaN();
  });

  it("uses the given type", () => {
    expect(emptyFormValues(TransactionType.RECEIVABLE, "2026-06-01").type).toBe(
      TransactionType.RECEIVABLE,
    );
  });

  it("starts from a prefill: title, amount, day and status", () => {
    const values = emptyFormValues(undefined, "2026-06-01", {
      title: "New phone",
      amount: 2300,
      date: "2026-12-15",
      status: TransactionStatus.PAID,
    });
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
