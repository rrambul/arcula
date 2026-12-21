import { PurchaseListEntity, type PurchaseListProps } from "./purchase-list.entity";
import { PurchaseListItemEntity } from "./purchase-list-item.entity";
import { DomainRuleViolation } from "../../../../shared/domain/domain-rule-violation";

function item(id: string, position: number) {
  return new PurchaseListItemEntity({
    id,
    userId: "user-1",
    listId: "list-1",
    name: `Item ${id}`,
    unitPrice: 10,
    quantity: 1,
    bought: false,
    store: null,
    link: null,
    notes: null,
    position,
    createdAt: new Date("2026-11-01"),
    updatedAt: new Date("2026-11-01"),
  });
}

describe("PurchaseListEntity", () => {
  const props: PurchaseListProps = {
    id: "list-1",
    userId: "user-1",
    name: "Party supplies",
    notes: "For Saturday",
    items: [item("a", 0), item("b", 3)],
    wishlistItemId: "wish-1",
    plannedDate: new Date("2026-12-01"),
    createdAt: new Date("2026-11-01"),
    updatedAt: new Date("2026-11-02"),
  };

  it("exposes every prop via getters", () => {
    const list = new PurchaseListEntity(props);

    expect(list.id).toBe("list-1");
    expect(list.userId).toBe("user-1");
    expect(list.name).toBe("Party supplies");
    expect(list.notes).toBe("For Saturday");
    expect(list.items.map((i) => i.id)).toEqual(["a", "b"]);
    expect(list.wishlistItemId).toBe("wish-1");
    expect(list.plannedDate).toEqual(new Date("2026-12-01"));
    expect(list.createdAt).toEqual(new Date("2026-11-01"));
    expect(list.updatedAt).toEqual(new Date("2026-11-02"));
  });

  it("knows which items are its own", () => {
    const list = new PurchaseListEntity(props);

    expect(list.hasItem("a")).toBe(true);
    expect(list.hasItem("someone-elses")).toBe(false);
  });

  it("puts a new item after the highest position", () => {
    expect(new PurchaseListEntity(props).nextItemPosition()).toBe(4);
  });

  it("puts the first item of an empty list at position 0", () => {
    expect(new PurchaseListEntity({ ...props, items: [] }).nextItemPosition()).toBe(0);
  });

  it("toPlain() turns the items into plain objects too", () => {
    const plain = new PurchaseListEntity(props).toPlain();

    expect(plain.items).toEqual([props.items[0]!.toPlain(), props.items[1]!.toPlain()]);
    expect(plain.items[0]).not.toBeInstanceOf(PurchaseListItemEntity);
    expect(plain.wishlistItemId).toBe("wish-1");
  });

  it("hasItems is true only when every id is one of its items", () => {
    const list = new PurchaseListEntity(props);
    expect(list.hasItems(["a", "b"])).toBe(true);
    expect(list.hasItems([])).toBe(true);
    expect(list.hasItems(["a", "z"])).toBe(false);
  });

  it("plans a list that is not planned yet", () => {
    const list = new PurchaseListEntity({ ...props, wishlistItemId: null, plannedDate: null });
    expect(() => list.assertCanBePlanned()).not.toThrow();
  });

  it("refuses to plan a list twice", () => {
    expect(() => new PurchaseListEntity(props).assertCanBePlanned()).toThrow(
      new DomainRuleViolation("This list is already planned. Move its wishlist entry instead."),
    );
  });
});
