import { describe, it, expect } from "vitest";
import {
  createPurchaseWishlistItemSchema,
  updatePurchaseWishlistItemSchema,
  reorderPurchaseWishlistSchema,
  scheduleWishlistItemSchema,
} from "./purchase-wishlist";

describe("createPurchaseWishlistItemSchema", () => {
  const valid = { title: "New Laptop", price: 5000, plannedDate: "2026-08-01" };

  it("accepts valid input", () => {
    const result = createPurchaseWishlistItemSchema.parse(valid);
    expect(result.title).toBe("New Laptop");
    expect(result.price).toBe(5000);
    expect(result.category).toBe("SHORT_TERM");
  });

  it("defaults category to SHORT_TERM", () => {
    expect(createPurchaseWishlistItemSchema.parse(valid).category).toBe("SHORT_TERM");
  });

  it("accepts LONG_TERM category", () => {
    expect(
      createPurchaseWishlistItemSchema.parse({ ...valid, category: "LONG_TERM" }).category,
    ).toBe("LONG_TERM");
  });

  it("rejects empty title", () => {
    expect(() => createPurchaseWishlistItemSchema.parse({ ...valid, title: "" })).toThrow(
      /title is required/i,
    );
  });

  it("rejects negative price", () => {
    expect(() => createPurchaseWishlistItemSchema.parse({ ...valid, price: -1 })).toThrow(
      /positive/i,
    );
  });

  it("accepts zero price", () => {
    expect(createPurchaseWishlistItemSchema.parse({ ...valid, price: 0 }).price).toBe(0);
  });

  it("rejects invalid category", () => {
    expect(() =>
      createPurchaseWishlistItemSchema.parse({ ...valid, category: "MEDIUM_TERM" }),
    ).toThrow();
  });

  it("defaults tier to ESSENTIAL", () => {
    expect(createPurchaseWishlistItemSchema.parse(valid).tier).toBe("ESSENTIAL");
  });

  it("accepts QUALITY_OF_LIFE and LUXURY tiers", () => {
    expect(createPurchaseWishlistItemSchema.parse({ ...valid, tier: "QUALITY_OF_LIFE" }).tier).toBe(
      "QUALITY_OF_LIFE",
    );
    expect(createPurchaseWishlistItemSchema.parse({ ...valid, tier: "LUXURY" }).tier).toBe(
      "LUXURY",
    );
  });

  it("rejects invalid tier", () => {
    expect(() => createPurchaseWishlistItemSchema.parse({ ...valid, tier: "PREMIUM" })).toThrow();
  });

  it("accepts optional description", () => {
    const result = createPurchaseWishlistItemSchema.parse({ ...valid, description: "MacBook Pro" });
    expect(result.description).toBe("MacBook Pro");
  });
});

describe("payment method and installments", () => {
  const valid = { title: "New Laptop", price: 5000, plannedDate: "2026-08-01" };

  it("leaves both out of a create that does not send them", () => {
    const result = createPurchaseWishlistItemSchema.parse(valid);
    expect(result.paymentMethod).toBeUndefined();
    expect(result.installments).toBeUndefined();
  });

  it("accepts every payment method and a whole number of installments", () => {
    for (const paymentMethod of ["PIX", "CREDIT_CARD", "DEBIT_CARD", "BOLETO", "CASH"]) {
      expect(
        createPurchaseWishlistItemSchema.parse({ ...valid, paymentMethod }).paymentMethod,
      ).toBe(paymentMethod);
    }
    expect(
      createPurchaseWishlistItemSchema.parse({ ...valid, installments: 10 }).installments,
    ).toBe(10);
    expect(updatePurchaseWishlistItemSchema.parse({ installments: 48 }).installments).toBe(48);
  });

  it("reads an empty select value and null as not decided", () => {
    expect(
      createPurchaseWishlistItemSchema.parse({ ...valid, paymentMethod: "" }).paymentMethod,
    ).toBeNull();
    expect(
      updatePurchaseWishlistItemSchema.parse({ paymentMethod: null }).paymentMethod,
    ).toBeNull();
  });

  it("rejects an unknown payment method", () => {
    expect(() =>
      createPurchaseWishlistItemSchema.parse({ ...valid, paymentMethod: "CHEQUE" }),
    ).toThrow();
    expect(() => updatePurchaseWishlistItemSchema.parse({ paymentMethod: "CHEQUE" })).toThrow();
  });

  it("rejects zero, fractional and too many installments", () => {
    for (const installments of [0, 2.5, 49]) {
      expect(() => createPurchaseWishlistItemSchema.parse({ ...valid, installments })).toThrow();
      expect(() => updatePurchaseWishlistItemSchema.parse({ installments })).toThrow();
    }
  });
});

describe("updatePurchaseWishlistItemSchema", () => {
  it("accepts partial input", () => {
    expect(updatePurchaseWishlistItemSchema.parse({ title: "Updated" })).toMatchObject({
      title: "Updated",
    });
  });

  it("accepts purchased flag", () => {
    expect(updatePurchaseWishlistItemSchema.parse({ purchased: true })).toMatchObject({
      purchased: true,
    });
  });
});

describe("reorderPurchaseWishlistSchema", () => {
  it("accepts valid UUID array", () => {
    const ids = ["550e8400-e29b-41d4-a716-446655440000", "550e8400-e29b-41d4-a716-446655440001"];
    expect(reorderPurchaseWishlistSchema.parse({ orderedIds: ids })).toMatchObject({
      orderedIds: ids,
    });
  });

  it("rejects non-UUID strings", () => {
    expect(() => reorderPurchaseWishlistSchema.parse({ orderedIds: ["not-uuid"] })).toThrow();
  });

  it("accepts empty array", () => {
    expect(reorderPurchaseWishlistSchema.parse({ orderedIds: [] })).toMatchObject({
      orderedIds: [],
    });
  });
});

describe("scheduleWishlistItemSchema", () => {
  const transactionId = "00000000-0000-4000-8000-000000000001";
  const categoryId = "00000000-0000-4000-8000-000000000002";

  it("accepts linking an existing transaction", () => {
    expect(scheduleWishlistItemSchema.parse({ transactionId })).toEqual({ transactionId });
  });

  it("accepts creating a planned expense in a category", () => {
    expect(scheduleWishlistItemSchema.parse({ categoryId })).toEqual({ categoryId });
  });

  it("rejects both at once", () => {
    expect(scheduleWishlistItemSchema.safeParse({ transactionId, categoryId }).success).toBe(false);
  });

  it("rejects neither", () => {
    expect(scheduleWishlistItemSchema.safeParse({}).success).toBe(false);
  });
});

describe("fundId and transactionId on update", () => {
  it("turn an empty string from a <select> into null", () => {
    expect(updatePurchaseWishlistItemSchema.parse({ fundId: "", transactionId: "" })).toEqual({
      fundId: null,
      transactionId: null,
    });
  });
});
