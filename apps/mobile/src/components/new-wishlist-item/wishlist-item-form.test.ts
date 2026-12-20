import { describe, expect, it } from "vitest";

import { makeWishlistItem } from "../../test-utils";
import {
  buildWishlistItemPayload,
  canSaveWishlistItem,
  initialWishlistItemForm,
  wishlistInstallments,
  wishlistItemDatesValid,
  type WishlistItemFormState,
} from "./wishlist-item-form";

function form(overrides: Partial<WishlistItemFormState> = {}): WishlistItemFormState {
  return {
    ...initialWishlistItemForm(undefined, "2026-06-10"),
    title: "Laptop",
    price: "4500",
    ...overrides,
  };
}

describe("initialWishlistItemForm", () => {
  it("starts a new item as a short-term essential planned for today", () => {
    expect(initialWishlistItemForm(undefined, "2026-06-10")).toEqual({
      title: "",
      price: "",
      description: "",
      category: "SHORT_TERM",
      tier: "ESSENTIAL",
      paymentMethod: null,
      installments: "1",
      plannedDate: "2026-06-10",
      fundId: null,
    });
  });

  it("dates a new item today by default", () => {
    expect(initialWishlistItemForm().plannedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("prefills every field from an existing item", () => {
    const existing = makeWishlistItem({
      title: "Bike",
      price: 2000,
      description: "Road bike",
      category: "LONG_TERM",
      tier: "LUXURY",
      paymentMethod: "CREDIT_CARD",
      installments: 10,
      plannedDate: new Date("2026-12-01"),
      fundId: "fund-1",
    });
    expect(initialWishlistItemForm(existing, "2026-06-10")).toEqual({
      title: "Bike",
      price: "2000",
      description: "Road bike",
      category: "LONG_TERM",
      tier: "LUXURY",
      paymentMethod: "CREDIT_CARD",
      installments: "10",
      plannedDate: "2026-12-01",
      fundId: "fund-1",
    });
  });
});

describe("canSaveWishlistItem", () => {
  it("allows a titled item with a positive price", () => {
    expect(canSaveWishlistItem(form(), false)).toBe(true);
  });

  it("blocks a blank title, a zero price or a request in flight", () => {
    expect(canSaveWishlistItem(form({ title: " " }), false)).toBe(false);
    expect(canSaveWishlistItem(form({ price: "0" }), false)).toBe(false);
    expect(canSaveWishlistItem(form(), true)).toBe(false);
  });

  it("blocks an installments count that is not a whole number of 1 or more", () => {
    expect(canSaveWishlistItem(form({ installments: "0" }), false)).toBe(false);
    expect(canSaveWishlistItem(form({ installments: "2.5" }), false)).toBe(false);
    expect(canSaveWishlistItem(form({ installments: "" }), false)).toBe(true);
  });
});

describe("wishlistInstallments", () => {
  it("reads a whole number of 1 or more, and a blank field as 1", () => {
    expect(wishlistInstallments(form({ installments: " 12 " }))).toBe(12);
    expect(wishlistInstallments(form({ installments: "" }))).toBe(1);
  });

  it("is null for zero, a fraction or text", () => {
    expect(wishlistInstallments(form({ installments: "0" }))).toBeNull();
    expect(wishlistInstallments(form({ installments: "2,5" }))).toBeNull();
    expect(wishlistInstallments(form({ installments: "abc" }))).toBeNull();
  });
});

describe("buildWishlistItemPayload", () => {
  it("trims text, reads a decimal comma and sends the date as ISO", () => {
    expect(
      buildWishlistItemPayload(
        form({ title: " Laptop ", price: "4500,90", description: " M4 ", fundId: "fund-1" }),
      ),
    ).toEqual({
      title: "Laptop",
      description: "M4",
      price: 4500.9,
      category: "SHORT_TERM",
      tier: "ESSENTIAL",
      paymentMethod: null,
      installments: 1,
      plannedDate: "2026-06-10T00:00:00.000Z",
      fundId: "fund-1",
    });
  });

  it("sends the payment method and the installments as a number", () => {
    expect(
      buildWishlistItemPayload(form({ paymentMethod: "CREDIT_CARD", installments: "10" })),
    ).toMatchObject({ paymentMethod: "CREDIT_CARD", installments: 10 });
  });

  it("sends blank notes as null", () => {
    expect(buildWishlistItemPayload(form({ description: "  " })).description).toBeNull();
  });
});

describe("wishlistItemDatesValid", () => {
  it("accepts a valid planned date", () => {
    expect(wishlistItemDatesValid(form())).toBe(true);
  });

  it("rejects a blank, malformed or impossible planned date", () => {
    expect(wishlistItemDatesValid(form({ plannedDate: "" }))).toBe(false);
    expect(wishlistItemDatesValid(form({ plannedDate: "2026-13-45" }))).toBe(false);
    expect(wishlistItemDatesValid(form({ plannedDate: "2026-02-30" }))).toBe(false);
  });
});
