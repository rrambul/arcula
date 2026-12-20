import { Decimal } from "@prisma/client/runtime/library";
import { PurchaseListMapper, type PurchaseListRecord } from "./purchase-list.mapper";

describe("PurchaseListMapper", () => {
  const now = new Date();
  const record: PurchaseListRecord = {
    id: "list-1",
    userId: "user-1",
    name: "Party supplies",
    notes: "Saturday",
    createdAt: now,
    updatedAt: now,
    items: [
      {
        id: "item-1",
        userId: "user-1",
        listId: "list-1",
        name: "Cups",
        unitPrice: new Decimal("2.50"),
        quantity: 10,
        bought: false,
        store: null,
        link: null,
        notes: null,
        position: 0,
        createdAt: now,
        updatedAt: now,
      },
    ],
    wishlistItem: { id: "wish-1", plannedDate: new Date("2026-12-01") },
  };

  it("maps the list with its items and its wishlist entry", () => {
    const list = PurchaseListMapper.toDomain(record);

    expect(list.id).toBe("list-1");
    expect(list.name).toBe("Party supplies");
    expect(list.notes).toBe("Saturday");
    expect(list.items).toHaveLength(1);
    expect(list.items[0]!.unitPrice).toBe(2.5);
    expect(list.wishlistItemId).toBe("wish-1");
    expect(list.plannedDate).toEqual(new Date("2026-12-01"));
  });

  it("maps a list that is not planned", () => {
    const list = PurchaseListMapper.toDomain({ ...record, wishlistItem: null });

    expect(list.wishlistItemId).toBeNull();
    expect(list.plannedDate).toBeNull();
  });
});
