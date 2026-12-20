import { describe, expect, it } from "vitest";
import { firstWishlistCharge, wishlistCharges } from "./wishlist-charges";

const base = { price: 1200, plannedDate: "2026-11-30", installments: 1, transactionId: null };

describe("wishlistCharges", () => {
  it("is one payment at the full price for an item paid in one go", () => {
    expect(wishlistCharges(base)).toEqual([
      { month: "2026-11", amount: 1200, number: 1, count: 1 },
    ]);
  });

  it("pays one installment a month from the planned month, across the year end", () => {
    const charges = wishlistCharges({ ...base, price: 1000, installments: 3 });
    expect(charges.map((c) => [c.month, c.amount, c.number])).toEqual([
      ["2026-11", 333.33, 1],
      ["2026-12", 333.33, 2],
      ["2027-01", 333.34, 3],
    ]);
  });

  it("is one full payment once scheduled: scheduling records a single expense", () => {
    expect(wishlistCharges({ ...base, installments: 10, transactionId: "tx-1" })).toEqual([
      { month: "2026-11", amount: 1200, number: 1, count: 1 },
    ]);
  });

  it("reads an ISO date string by its own month", () => {
    const charges = wishlistCharges({ ...base, plannedDate: "2027-01-01T00:00:00.000Z" });
    expect(charges[0]!.month).toBe("2027-01");
  });
});

describe("firstWishlistCharge", () => {
  it("matches the first of the item's charges", () => {
    const item = { ...base, price: 1000, installments: 3 };
    expect(firstWishlistCharge(item)).toBe(wishlistCharges(item)[0]!.amount);
    expect(firstWishlistCharge(base)).toBe(1200);
  });
});
