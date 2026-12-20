import { Decimal } from "@prisma/client/runtime/library";
import { PurchaseListItemMapper } from "./purchase-list-item.mapper";

describe("PurchaseListItemMapper", () => {
  const now = new Date();
  const record = {
    id: "item-1",
    userId: "user-1",
    listId: "list-1",
    name: "Balloons",
    unitPrice: new Decimal("12.50"),
    quantity: 4,
    bought: true,
    store: "Party Shop",
    link: null,
    notes: null,
    position: 3,
    createdAt: now,
    updatedAt: now,
  };

  it("maps a Prisma record to a domain entity", () => {
    const item = PurchaseListItemMapper.toDomain(record);

    expect(item.id).toBe("item-1");
    expect(item.listId).toBe("list-1");
    expect(item.name).toBe("Balloons");
    expect(item.quantity).toBe(4);
    expect(item.bought).toBe(true);
    expect(item.store).toBe("Party Shop");
    expect(item.link).toBeNull();
    expect(item.position).toBe(3);
  });

  it("converts the Decimal unit price to a number", () => {
    const item = PurchaseListItemMapper.toDomain(record);

    expect(item.unitPrice).toBe(12.5);
    expect(typeof item.unitPrice).toBe("number");
  });
});
