import { PurchaseWishlistItemMapper } from "./purchase-wishlist-item.mapper";
import { Decimal } from "@prisma/client/runtime/library";

describe("PurchaseWishlistItemMapper", () => {
  const now = new Date();

  const basePrismaItem = {
    id: "wish-1",
    userId: "user-1",
    title: "New Monitor",
    description: "4K ultrawide",
    price: new Decimal("2500.00"),
    category: "SHORT_TERM",
    tier: "ESSENTIAL",
    paymentMethod: null,
    installments: 1,
    purchased: false,
    purchasedAt: null,
    plannedDate: now,
    position: 0,
    fundId: null,
    transactionId: null,
    purchaseListId: null,
    createdAt: now,
    updatedAt: now,
  };

  it("maps Prisma record to domain entity", () => {
    const entity = PurchaseWishlistItemMapper.toDomain(basePrismaItem);

    expect(entity.id).toBe("wish-1");
    expect(entity.title).toBe("New Monitor");
    expect(entity.description).toBe("4K ultrawide");
    expect(entity.category).toBe("SHORT_TERM");
    expect(entity.purchased).toBe(false);
    expect(entity.position).toBe(0);
  });

  it("converts Decimal price to number", () => {
    const entity = PurchaseWishlistItemMapper.toDomain(basePrismaItem);

    expect(entity.price).toBe(2500);
    expect(typeof entity.price).toBe("number");
  });

  it("maps an explicit tier", () => {
    const entity = PurchaseWishlistItemMapper.toDomain({
      ...basePrismaItem,
      tier: "LUXURY",
    });

    expect(entity.tier).toBe("LUXURY");
  });

  it("handles null description", () => {
    const entity = PurchaseWishlistItemMapper.toDomain({
      ...basePrismaItem,
      description: null,
    });

    expect(entity.description).toBeNull();
  });

  it("maps the payment method and the installments", () => {
    const undecided = PurchaseWishlistItemMapper.toDomain(basePrismaItem);
    expect(undecided.paymentMethod).toBeNull();
    expect(undecided.installments).toBe(1);

    const split = PurchaseWishlistItemMapper.toDomain({
      ...basePrismaItem,
      paymentMethod: "CREDIT_CARD",
      installments: 10,
    });
    expect(split.paymentMethod).toBe("CREDIT_CARD");
    expect(split.installments).toBe(10);
  });
});
