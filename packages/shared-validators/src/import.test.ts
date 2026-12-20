import { describe, it, expect } from "vitest";
import { importPreviewSchema, importCommitRowSchema, importCommitSchema } from "./import";
import { TransactionType, TransactionStatus } from "@arcula/shared-types";

const UUID = "11111111-1111-1111-1111-111111111111";

describe("importPreviewSchema", () => {
  it("accepts raw csv with no card", () => {
    expect(importPreviewSchema.parse({ csv: "a,b,c" }).csv).toBe("a,b,c");
  });

  it("coerces an empty-string creditCardId to null", () => {
    expect(importPreviewSchema.parse({ csv: "x", creditCardId: "" }).creditCardId).toBeNull();
  });

  it("accepts a uuid creditCardId", () => {
    expect(importPreviewSchema.parse({ csv: "x", creditCardId: UUID }).creditCardId).toBe(UUID);
  });

  it("rejects empty csv", () => {
    expect(() => importPreviewSchema.parse({ csv: "" })).toThrow(/csv is required/i);
  });

  it("rejects a non-uuid, non-empty creditCardId", () => {
    expect(() => importPreviewSchema.parse({ csv: "x", creditCardId: "nope" })).toThrow();
  });
});

describe("importCommitRowSchema", () => {
  const valid = {
    categoryId: UUID,
    title: "Lunch",
    amount: 42.5,
    date: "2026-06-01",
    type: TransactionType.EXPENSE,
    status: TransactionStatus.PAID,
  };

  it("accepts a valid row and coerces the date", () => {
    const r = importCommitRowSchema.parse(valid);
    expect(r.date).toBeInstanceOf(Date);
    expect(r.title).toBe("Lunch");
  });

  it("rejects a non-uuid categoryId", () => {
    expect(() => importCommitRowSchema.parse({ ...valid, categoryId: "x" })).toThrow(
      /invalid category id/i,
    );
  });

  it("rejects a non-positive amount", () => {
    expect(() => importCommitRowSchema.parse({ ...valid, amount: 0 })).toThrow(/positive/i);
  });

  it("accepts an installment pair within bounds", () => {
    const r = importCommitRowSchema.parse({ ...valid, installmentNumber: 2, installmentTotal: 6 });
    expect(r.installmentNumber).toBe(2);
    expect(r.installmentTotal).toBe(6);
  });

  it("rejects installmentTotal below 2", () => {
    expect(() => importCommitRowSchema.parse({ ...valid, installmentTotal: 1 })).toThrow();
  });

  it("rejects installmentNumber above 48", () => {
    expect(() => importCommitRowSchema.parse({ ...valid, installmentNumber: 49 })).toThrow();
  });
});

describe("importCommitSchema", () => {
  const row = {
    categoryId: UUID,
    title: "Lunch",
    amount: 10,
    date: "2026-06-01",
    type: TransactionType.EXPENSE,
    status: TransactionStatus.PAID,
  };

  it("accepts rows attached to an existing card", () => {
    const r = importCommitSchema.parse({ creditCardId: UUID, rows: [row] });
    expect(r.rows).toHaveLength(1);
  });

  it("accepts a newCard payload", () => {
    const r = importCommitSchema.parse({
      newCard: { name: "Nu", creditLimit: 1000, closingDay: 10, dueDay: 20 },
      rows: [row],
    });
    expect(r.newCard?.name).toBe("Nu");
  });

  it("rejects an empty rows array", () => {
    expect(() => importCommitSchema.parse({ rows: [] })).toThrow(/nothing to import/i);
  });

  it("rejects more than 1000 rows", () => {
    expect(() => importCommitSchema.parse({ rows: Array(1001).fill(row) })).toThrow();
  });
});
