import { describe, it, expect } from "vitest";
import {
  createTransactionSchema,
  updateTransactionSchema,
  transactionQuerySchema,
  copyMonthSchema,
  bulkUpdateTransactionStatusSchema,
} from "./transaction";
import { TransactionType, TransactionStatus } from "@arcula/shared-types";

describe("createTransactionSchema", () => {
  const valid = {
    categoryId: "550e8400-e29b-41d4-a716-446655440000",
    title: "Groceries",
    amount: 150.5,
    date: "2026-05-01",
    type: TransactionType.EXPENSE,
    status: TransactionStatus.PAID,
  };

  it("accepts valid input", () => {
    const result = createTransactionSchema.parse(valid);
    expect(result.title).toBe("Groceries");
    expect(result.amount).toBe(150.5);
    expect(result.date).toBeInstanceOf(Date);
  });

  it("coerces date string to Date", () => {
    const result = createTransactionSchema.parse(valid);
    expect(result.date).toBeInstanceOf(Date);
  });

  it("transforms empty creditCardId to null", () => {
    const result = createTransactionSchema.parse({ ...valid, creditCardId: "" });
    expect(result.creditCardId).toBeNull();
  });

  it("transforms empty fundId to null", () => {
    const result = createTransactionSchema.parse({ ...valid, fundId: "" });
    expect(result.fundId).toBeNull();
  });

  it("keeps valid creditCardId uuid", () => {
    const uuid = "550e8400-e29b-41d4-a716-446655440000";
    const result = createTransactionSchema.parse({ ...valid, creditCardId: uuid });
    expect(result.creditCardId).toBe(uuid);
  });

  it("accepts null creditCardId", () => {
    const result = createTransactionSchema.parse({ ...valid, creditCardId: null });
    expect(result.creditCardId).toBeNull();
  });

  it("keeps valid fundId uuid", () => {
    const uuid = "550e8400-e29b-41d4-a716-446655440000";
    const result = createTransactionSchema.parse({ ...valid, fundId: uuid });
    expect(result.fundId).toBe(uuid);
  });

  it("accepts null fundId", () => {
    const result = createTransactionSchema.parse({ ...valid, fundId: null });
    expect(result.fundId).toBeNull();
  });

  it("rejects empty title", () => {
    expect(() => createTransactionSchema.parse({ ...valid, title: "" })).toThrow(/titleRequired/);
  });

  it("rejects zero amount", () => {
    expect(() => createTransactionSchema.parse({ ...valid, amount: 0 })).toThrow(/positive/i);
  });

  it("rejects negative amount", () => {
    expect(() => createTransactionSchema.parse({ ...valid, amount: -10 })).toThrow(/positive/i);
  });

  it("rejects invalid categoryId", () => {
    expect(() => createTransactionSchema.parse({ ...valid, categoryId: "not-uuid" })).toThrow();
  });

  it("rejects invalid type", () => {
    expect(() => createTransactionSchema.parse({ ...valid, type: "INVALID" })).toThrow();
  });

  it("rejects invalid status", () => {
    expect(() => createTransactionSchema.parse({ ...valid, status: "INVALID" })).toThrow();
  });

  it("accepts optional recurrenceEndDate", () => {
    const result = createTransactionSchema.parse({ ...valid, recurrenceEndDate: "2026-12-01" });
    expect(result.recurrenceEndDate).toBeInstanceOf(Date);
  });
});

describe("updateTransactionSchema", () => {
  it("accepts partial input", () => {
    expect(updateTransactionSchema.parse({ amount: 200 })).toMatchObject({ amount: 200 });
  });
});

describe("transactionQuerySchema", () => {
  it("accepts valid month format", () => {
    expect(transactionQuerySchema.parse({ month: "2026-05" })).toMatchObject({ month: "2026-05" });
  });

  it("rejects invalid month format", () => {
    expect(() => transactionQuerySchema.parse({ month: "2026-5" })).toThrow(/yyyy-mm/i);
  });

  it("accepts empty object", () => {
    expect(transactionQuerySchema.parse({})).toEqual({});
  });

  it("accepts type filter", () => {
    expect(transactionQuerySchema.parse({ type: TransactionType.EXPENSE })).toMatchObject({
      type: "EXPENSE",
    });
  });

  it("accepts status filter", () => {
    expect(transactionQuerySchema.parse({ status: TransactionStatus.PAID })).toMatchObject({
      status: "PAID",
    });
  });

  it("accepts categoryId filter", () => {
    const uuid = "550e8400-e29b-41d4-a716-446655440000";
    expect(transactionQuerySchema.parse({ categoryId: uuid })).toMatchObject({ categoryId: uuid });
  });

  it("rejects invalid categoryId", () => {
    expect(() => transactionQuerySchema.parse({ categoryId: "bad" })).toThrow();
  });

  it("accepts all filters combined", () => {
    const result = transactionQuerySchema.parse({
      month: "2026-05",
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PAID,
      categoryId: "550e8400-e29b-41d4-a716-446655440000",
    });
    expect(result.month).toBe("2026-05");
    expect(result.type).toBe("EXPENSE");
    expect(result.status).toBe("PAID");
  });
});

describe("copyMonthSchema", () => {
  it("accepts two distinct valid months", () => {
    expect(copyMonthSchema.parse({ fromMonth: "2026-01", toMonth: "2026-02" })).toMatchObject({
      fromMonth: "2026-01",
      toMonth: "2026-02",
    });
  });

  it("rejects a bad month format", () => {
    expect(() => copyMonthSchema.parse({ fromMonth: "2026-1", toMonth: "2026-02" })).toThrow(
      /yyyy-mm/i,
    );
  });

  it("rejects identical source and destination months", () => {
    expect(() => copyMonthSchema.parse({ fromMonth: "2026-02", toMonth: "2026-02" })).toThrow(
      /differ/i,
    );
  });
});

describe("bulkUpdateTransactionStatusSchema", () => {
  const id = "550e8400-e29b-41d4-a716-446655440000";

  it("accepts a list of id/status pairs", () => {
    const result = bulkUpdateTransactionStatusSchema.parse({
      items: [{ id, status: TransactionStatus.PAID }],
    });
    expect(result.items).toHaveLength(1);
  });

  it("rejects an empty list", () => {
    expect(() => bulkUpdateTransactionStatusSchema.parse({ items: [] })).toThrow();
  });

  it("rejects a non-uuid id", () => {
    expect(() =>
      bulkUpdateTransactionStatusSchema.parse({
        items: [{ id: "abc", status: TransactionStatus.PAID }],
      }),
    ).toThrow();
  });

  it("rejects more than 500 items", () => {
    const items = Array.from({ length: 501 }, () => ({ id, status: TransactionStatus.PAID }));
    expect(() => bulkUpdateTransactionStatusSchema.parse({ items })).toThrow();
  });
});
