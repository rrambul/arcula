import { toPurchaseListView } from "./purchase-list-view";
import { PurchaseListEntity } from "../domain/entities/purchase-list.entity";
import { PurchaseListItemEntity } from "../domain/entities/purchase-list-item.entity";

const now = new Date("2026-11-01");

function item(id: string, unitPrice: number, quantity: number, bought: boolean) {
  return new PurchaseListItemEntity({
    id,
    userId: "user-1",
    listId: "list-1",
    name: id,
    unitPrice,
    quantity,
    bought,
    store: null,
    link: null,
    notes: null,
    position: 0,
    createdAt: now,
    updatedAt: now,
  });
}

describe("toPurchaseListView", () => {
  it("adds the totals to the plain list", () => {
    const list = new PurchaseListEntity({
      id: "list-1",
      userId: "user-1",
      name: "Party supplies",
      notes: null,
      items: [item("cups", 2.5, 10, true), item("cake", 120, 1, false)],
      wishlistItemId: "wish-1",
      plannedDate: new Date("2026-12-01"),
      createdAt: now,
      updatedAt: now,
    });

    const view = toPurchaseListView(list);

    expect(view).toMatchObject({
      id: "list-1",
      name: "Party supplies",
      total: 145,
      boughtTotal: 25,
      wishlistItemId: "wish-1",
      plannedDate: new Date("2026-12-01"),
    });
    expect(view.items.map((i) => i.id)).toEqual(["cups", "cake"]);
  });
});
