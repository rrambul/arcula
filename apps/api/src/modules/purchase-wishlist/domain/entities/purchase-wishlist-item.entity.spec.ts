import {
  PurchaseWishlistItemEntity,
  PurchaseWishlistItemProps,
} from "./purchase-wishlist-item.entity";

describe("PurchaseWishlistItemEntity", () => {
  const baseProps: PurchaseWishlistItemProps = {
    id: "wish-1",
    userId: "user-1",
    title: "New Monitor",
    description: "4K ultrawide",
    price: 2500,
    category: "SHORT_TERM",
    tier: "ESSENTIAL",
    paymentMethod: null,
    installments: 1,
    transactionId: null,
    purchaseListId: null,
    purchased: false,
    purchasedAt: null,
    plannedDate: new Date("2026-07-01"),
    position: 0,
    fundId: null,
    createdAt: new Date("2026-05-01"),
    updatedAt: new Date("2026-05-01"),
  };

  it("exposes all props via getters", () => {
    const entity = new PurchaseWishlistItemEntity(baseProps);

    expect(entity.id).toBe("wish-1");
    expect(entity.userId).toBe("user-1");
    expect(entity.title).toBe("New Monitor");
    expect(entity.description).toBe("4K ultrawide");
    expect(entity.price).toBe(2500);
    expect(entity.category).toBe("SHORT_TERM");
    expect(entity.purchased).toBe(false);
    expect(entity.plannedDate).toEqual(new Date("2026-07-01"));
    expect(entity.position).toBe(0);
    expect(entity.fundId).toBeNull();
    expect(entity.createdAt).toEqual(new Date("2026-05-01"));
    expect(entity.updatedAt).toEqual(new Date("2026-05-01"));
  });

  it("exposes the payment method and the installments", () => {
    const undecided = new PurchaseWishlistItemEntity(baseProps);
    expect(undecided.paymentMethod).toBeNull();
    expect(undecided.installments).toBe(1);

    const split = new PurchaseWishlistItemEntity({
      ...baseProps,
      paymentMethod: "CREDIT_CARD",
      installments: 10,
    });
    expect(split.paymentMethod).toBe("CREDIT_CARD");
    expect(split.installments).toBe(10);
  });

  it("handles null description", () => {
    const entity = new PurchaseWishlistItemEntity({ ...baseProps, description: null });

    expect(entity.description).toBeNull();
  });

  it("handles purchased=true", () => {
    const entity = new PurchaseWishlistItemEntity({ ...baseProps, purchased: true });

    expect(entity.purchased).toBe(true);
  });

  it("returns a plain object via toPlain()", () => {
    const entity = new PurchaseWishlistItemEntity(baseProps);
    const plain = entity.toPlain();

    expect(plain).toEqual(baseProps);
  });

  it("toPlain() returns a new object", () => {
    const entity = new PurchaseWishlistItemEntity(baseProps);
    const plain = entity.toPlain();

    expect(plain).not.toBe(baseProps);
  });
});
