import { describe, it, expect } from "vitest";
import {
  itemsForView,
  markAllBought,
  moveInView,
  openItemCount,
  applyItemPatch,
  lineTotal,
  listProgress,
  listTotals,
  moveItemOrder,
  reorderItems,
} from "./purchase-list-math";
import { makePurchaseList, makePurchaseListItem } from "@/test-utils";

describe("lineTotal", () => {
  it("multiplies unit price by quantity, rounded to cents", () => {
    expect(lineTotal({ unitPrice: 12.5, quantity: 3 })).toBe(37.5);
    expect(lineTotal({ unitPrice: 0.1, quantity: 3 })).toBe(0.3);
  });
});

describe("listTotals", () => {
  it("sums every line, and the bought lines apart", () => {
    const totals = listTotals([
      { unitPrice: 10, quantity: 2, bought: true },
      { unitPrice: 5.55, quantity: 1, bought: false },
    ]);
    expect(totals).toEqual({ total: 25.55, boughtTotal: 20 });
  });

  it("is zero for an empty list", () => {
    expect(listTotals([])).toEqual({ total: 0, boughtTotal: 0 });
  });
});

describe("listProgress", () => {
  it("measures progress in money, not in rows", () => {
    const list = makePurchaseList({
      items: [
        makePurchaseListItem({ unitPrice: 900, bought: true }),
        makePurchaseListItem({ unitPrice: 50 }),
        makePurchaseListItem({ unitPrice: 50 }),
      ],
    });
    expect(listProgress(list)).toEqual({
      itemCount: 3,
      boughtCount: 1,
      percent: 90,
      remaining: 100,
    });
  });

  it("reads 100% for a list of free items once all are bought", () => {
    const list = makePurchaseList({
      items: [makePurchaseListItem({ unitPrice: 0, bought: true })],
    });
    expect(listProgress(list).percent).toBe(100);
  });

  it("reads 0% for an empty list", () => {
    expect(listProgress(makePurchaseList()).percent).toBe(0);
  });

  it("clamps a bought total above the total", () => {
    const list = makePurchaseList({
      items: [makePurchaseListItem({ unitPrice: 10, bought: true })],
      total: 10,
      boughtTotal: 12,
    });
    expect(listProgress(list)).toMatchObject({ percent: 100, remaining: 0 });
  });
});

describe("applyItemPatch", () => {
  const a = makePurchaseListItem({ id: "a", unitPrice: 10, quantity: 2 });
  const b = makePurchaseListItem({ id: "b", unitPrice: 5, store: "Shop" });
  const list = makePurchaseList({ items: [a, b] });

  it("patches one item and recomputes the totals", () => {
    const next = applyItemPatch(list, "a", { bought: true });
    expect(next.items[0]!.bought).toBe(true);
    expect(next.total).toBe(25);
    expect(next.boughtTotal).toBe(20);
    expect(list.items[0]!.bought).toBe(false);
  });

  it("treats an undefined key as no change, and null as a clear", () => {
    const next = applyItemPatch(list, "b", { store: undefined, notes: null, quantity: 3 });
    expect(next.items[1]).toMatchObject({ store: "Shop", notes: null, quantity: 3 });
    expect(next.total).toBe(35);
  });

  it("returns the same list for an unknown item", () => {
    expect(applyItemPatch(list, "nope", { bought: true })).toBe(list);
  });
});

describe("reorderItems", () => {
  const list = makePurchaseList({
    items: ["a", "b", "c"].map((id, position) => makePurchaseListItem({ id, position })),
  });

  it("puts the items in the given order and renumbers positions", () => {
    const next = reorderItems(list, ["c", "a", "b"]);
    expect(next.items.map((i) => [i.id, i.position])).toEqual([
      ["c", 0],
      ["a", 1],
      ["b", 2],
    ]);
  });

  it("ignores unknown ids and keeps left-out items at the end", () => {
    const next = reorderItems(list, ["b", "zzz"]);
    expect(next.items.map((i) => i.id)).toEqual(["b", "a", "c"]);
  });
});

describe("moveItemOrder", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }];

  it("swaps an item with its neighbour", () => {
    expect(moveItemOrder(items, "b", "up")).toEqual(["b", "a", "c"]);
    expect(moveItemOrder(items, "b", "down")).toEqual(["a", "c", "b"]);
  });

  it("returns null at the edges and for an unknown item", () => {
    expect(moveItemOrder(items, "a", "up")).toBeNull();
    expect(moveItemOrder(items, "c", "down")).toBeNull();
    expect(moveItemOrder(items, "x", "up")).toBeNull();
  });
});

describe("itemsForView", () => {
  const a = { id: "a", bought: true };
  const b = { id: "b", bought: false };
  const c = { id: "c", bought: false };

  it("keeps the list's order by default", () => {
    expect(itemsForView([a, b, c], false).map((i) => i.id)).toEqual(["a", "b", "c"]);
  });

  it("puts bought items after the rest, each group in list order", () => {
    expect(itemsForView([a, b, c], true).map((i) => i.id)).toEqual(["b", "c", "a"]);
  });
});

describe("moveInView", () => {
  // Positions: a (bought), b, c (bought), d. Shown bought-last: b, d, a, c.
  const items = [
    { id: "a", bought: true },
    { id: "b", bought: false },
    { id: "c", bought: true },
    { id: "d", bought: false },
  ];

  it("moves one slot in the list's own order when bought items stay in place", () => {
    expect(moveInView(items, "b", "up", false)).toEqual(["b", "a", "c", "d"]);
  });

  it("swaps with the next item shown beside it when bought items go last", () => {
    expect(moveInView(items, "b", "down", true)).toEqual(["a", "d", "c", "b"]);
    expect(moveInView(items, "c", "up", true)).toEqual(["c", "b", "a", "d"]);
  });

  it("can't move past the edge of its group", () => {
    expect(moveInView(items, "b", "up", true)).toBeNull();
    expect(moveInView(items, "c", "down", true)).toBeNull();
    expect(moveInView(items, "x", "up", true)).toBeNull();
  });
});

describe("openItemCount", () => {
  it("counts the items not yet bought", () => {
    expect(openItemCount([{ bought: true }, { bought: false }, { bought: false }])).toBe(2);
  });
});

describe("markAllBought", () => {
  it("ticks every item and makes the bought total the whole total", () => {
    const list = makePurchaseList({
      items: [
        makePurchaseListItem({ unitPrice: 10, quantity: 2, bought: true }),
        makePurchaseListItem({ unitPrice: 5, quantity: 1, bought: false }),
      ],
    });
    const next = markAllBought(list);
    expect(next.items.every((i) => i.bought)).toBe(true);
    expect(next.total).toBe(25);
    expect(next.boughtTotal).toBe(25);
  });
});
