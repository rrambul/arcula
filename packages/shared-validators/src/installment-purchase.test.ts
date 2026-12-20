import { describe, it, expect } from "vitest";
import {
  bulkUpdateInstallmentTransactionsSchema,
  createInstallmentPurchaseSchema,
  rescheduleInstallmentPurchaseSchema,
  updateInstallmentPurchaseSchema,
} from "./installment-purchase";

describe("createInstallmentPurchaseSchema", () => {
  const valid = {
    title: "New Laptop",
    totalAmount: 3000,
    numInstallments: 6,
    firstInstallmentDate: "2026-06-01",
    categoryId: "550e8400-e29b-41d4-a716-446655440000",
  };

  it("accepts valid input", () => {
    const result = createInstallmentPurchaseSchema.parse(valid);
    expect(result.title).toBe("New Laptop");
    expect(result.totalAmount).toBe(3000);
    expect(result.numInstallments).toBe(6);
    expect(result.firstInstallmentDate).toBeInstanceOf(Date);
  });

  it("rejects empty title", () => {
    expect(() => createInstallmentPurchaseSchema.parse({ ...valid, title: "" })).toThrow(
      /title is required/i,
    );
  });

  it("rejects zero total amount", () => {
    expect(() => createInstallmentPurchaseSchema.parse({ ...valid, totalAmount: 0 })).toThrow(
      /positive/i,
    );
  });

  it("rejects zero installments", () => {
    expect(() => createInstallmentPurchaseSchema.parse({ ...valid, numInstallments: 0 })).toThrow();
  });

  it("rejects more than 48 installments", () => {
    expect(() =>
      createInstallmentPurchaseSchema.parse({ ...valid, numInstallments: 49 }),
    ).toThrow();
  });

  it("accepts 48 installments", () => {
    expect(
      createInstallmentPurchaseSchema.parse({ ...valid, numInstallments: 48 }).numInstallments,
    ).toBe(48);
  });

  it("rejects invalid categoryId", () => {
    expect(() => createInstallmentPurchaseSchema.parse({ ...valid, categoryId: "bad" })).toThrow();
  });

  it("transforms empty creditCardId to null", () => {
    const result = createInstallmentPurchaseSchema.parse({ ...valid, creditCardId: "" });
    expect(result.creditCardId).toBeNull();
  });

  it("keeps valid creditCardId uuid", () => {
    const uuid = "550e8400-e29b-41d4-a716-446655440000";
    const result = createInstallmentPurchaseSchema.parse({ ...valid, creditCardId: uuid });
    expect(result.creditCardId).toBe(uuid);
  });

  it("accepts null creditCardId", () => {
    const result = createInstallmentPurchaseSchema.parse({ ...valid, creditCardId: null });
    expect(result.creditCardId).toBeNull();
  });

  it("transforms empty fundId to null", () => {
    const result = createInstallmentPurchaseSchema.parse({ ...valid, fundId: "" });
    expect(result.fundId).toBeNull();
  });

  it("keeps valid fundId uuid", () => {
    const uuid = "550e8400-e29b-41d4-a716-446655440000";
    const result = createInstallmentPurchaseSchema.parse({ ...valid, fundId: uuid });
    expect(result.fundId).toBe(uuid);
  });

  it("accepts null fundId", () => {
    const result = createInstallmentPurchaseSchema.parse({ ...valid, fundId: null });
    expect(result.fundId).toBeNull();
  });
});

describe("updateInstallmentPurchaseSchema", () => {
  it("accepts partial input", () => {
    expect(updateInstallmentPurchaseSchema.parse({ title: "Updated" })).toMatchObject({
      title: "Updated",
    });
  });

  it("accepts empty object", () => {
    expect(updateInstallmentPurchaseSchema.parse({})).toEqual({});
  });

  it("transforms empty creditCardId to null", () => {
    const result = updateInstallmentPurchaseSchema.parse({ creditCardId: "" });
    expect(result.creditCardId).toBeNull();
  });

  it("keeps valid creditCardId uuid", () => {
    const uuid = "550e8400-e29b-41d4-a716-446655440000";
    const result = updateInstallmentPurchaseSchema.parse({ creditCardId: uuid });
    expect(result.creditCardId).toBe(uuid);
  });

  it("transforms empty fundId to null", () => {
    const result = updateInstallmentPurchaseSchema.parse({ fundId: "" });
    expect(result.fundId).toBeNull();
  });

  it("keeps valid fundId uuid", () => {
    const uuid = "550e8400-e29b-41d4-a716-446655440000";
    const result = updateInstallmentPurchaseSchema.parse({ fundId: uuid });
    expect(result.fundId).toBe(uuid);
  });

  it("accepts null creditCardId", () => {
    const result = updateInstallmentPurchaseSchema.parse({ creditCardId: null });
    expect(result.creditCardId).toBeNull();
  });

  it("accepts null fundId", () => {
    const result = updateInstallmentPurchaseSchema.parse({ fundId: null });
    expect(result.fundId).toBeNull();
  });
});

describe("installment bulk + reschedule schemas", () => {
  const uuid = "550e8400-e29b-41d4-a716-446655440000";

  it("accepts an empty selector, meaning every installment of the purchase", () => {
    const result = bulkUpdateInstallmentTransactionsSchema.parse({
      patch: { categoryId: uuid },
    });
    expect(result.select).toBeUndefined();
  });

  it("rejects a patch that changes nothing", () => {
    expect(() => bulkUpdateInstallmentTransactionsSchema.parse({ patch: {} })).toThrow();
  });

  it("rejects a backwards installment range", () => {
    expect(() =>
      bulkUpdateInstallmentTransactionsSchema.parse({
        select: { fromInstallment: 9, toInstallment: 3 },
        patch: { status: "PAID" },
      }),
    ).toThrow();
  });

  it("turns an empty creditCardId into null, so a bulk edit can clear the card", () => {
    const result = bulkUpdateInstallmentTransactionsSchema.parse({
      patch: { creditCardId: "" },
    });
    expect(result.patch.creditCardId).toBeNull();
  });

  it("rejects a reschedule that asks for nothing", () => {
    expect(() => rescheduleInstallmentPurchaseSchema.parse({})).toThrow();
  });

  it("coerces the reschedule date", () => {
    const result = rescheduleInstallmentPurchaseSchema.parse({
      firstInstallmentDate: "2026-07-05",
    });
    expect(result.firstInstallmentDate).toBeInstanceOf(Date);
  });

  it("caps a plan at 48 installments", () => {
    expect(() => rescheduleInstallmentPurchaseSchema.parse({ numInstallments: 49 })).toThrow();
  });

  it("keeps the planned flag optional on create", () => {
    const result = createInstallmentPurchaseSchema.parse({
      title: "Sofa",
      totalAmount: 900,
      numInstallments: 3,
      firstInstallmentDate: "2026-10-01",
      categoryId: uuid,
      isPlanned: true,
    });
    expect(result.isPlanned).toBe(true);
  });
});
