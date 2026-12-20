import { PurchaseListItemEntity, type PurchaseListItemProps } from "./purchase-list-item.entity";

describe("PurchaseListItemEntity", () => {
  const props: PurchaseListItemProps = {
    id: "item-1",
    userId: "user-1",
    listId: "list-1",
    name: "Balloons",
    unitPrice: 12.5,
    quantity: 4,
    bought: false,
    store: "Party Shop",
    link: "https://example.com/balloons",
    notes: "Gold ones",
    position: 2,
    createdAt: new Date("2026-11-01"),
    updatedAt: new Date("2026-11-02"),
  };

  it("exposes every prop via getters", () => {
    const item = new PurchaseListItemEntity(props);

    expect(item.id).toBe("item-1");
    expect(item.userId).toBe("user-1");
    expect(item.listId).toBe("list-1");
    expect(item.name).toBe("Balloons");
    expect(item.unitPrice).toBe(12.5);
    expect(item.quantity).toBe(4);
    expect(item.bought).toBe(false);
    expect(item.store).toBe("Party Shop");
    expect(item.link).toBe("https://example.com/balloons");
    expect(item.notes).toBe("Gold ones");
    expect(item.position).toBe(2);
    expect(item.createdAt).toEqual(new Date("2026-11-01"));
    expect(item.updatedAt).toEqual(new Date("2026-11-02"));
  });

  it("toPlain() returns a copy of the props", () => {
    const plain = new PurchaseListItemEntity(props).toPlain();

    expect(plain).toEqual(props);
    expect(plain).not.toBe(props);
  });
});
