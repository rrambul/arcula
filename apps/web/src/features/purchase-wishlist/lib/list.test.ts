import { describe, it, expect } from "vitest";
import type { PurchaseWishlistItem } from "@arcula/shared-types";
import {
  countByTerm,
  monthDropId,
  orderWishlistItems,
  parseMonthDropId,
  sumPrices,
  swapWithinSection,
  toMonthDropTarget,
} from "./list";

const wish = (over: Partial<PurchaseWishlistItem>) =>
  ({ price: 0, position: 0, ...over }) as PurchaseWishlistItem;

describe("month drop ids", () => {
  it("round-trips a month through its droppable id", () => {
    expect(monthDropId("2026-08")).toBe("month-drop:2026-08");
    expect(parseMonthDropId("month-drop:2026-08")).toBe("2026-08");
  });

  it("reads an item id as no month", () => {
    expect(parseMonthDropId("a1")).toBeNull();
  });

  it("turns a droppable id into a drop target", () => {
    expect(toMonthDropTarget("month-drop:2026-08")).toEqual({ month: "2026-08" });
    expect(toMonthDropTarget("a1")).toEqual({ itemId: "a1" });
  });
});

describe("sumPrices", () => {
  it("adds the prices", () => {
    expect(sumPrices([{ price: 100 }, { price: 250.5 }])).toBe(350.5);
  });

  it("is 0 for no items", () => {
    expect(sumPrices([])).toBe(0);
  });
});

describe("orderWishlistItems", () => {
  it("sorts by global position", () => {
    const ordered = orderWishlistItems([
      wish({ id: "b", position: 2 }),
      wish({ id: "a", position: 1 }),
    ]);
    expect(ordered.map((i) => i.id)).toEqual(["a", "b"]);
  });

  it("maps an unknown tier to ESSENTIAL", () => {
    const [item] = orderWishlistItems([
      wish({ id: "a", tier: "LEGACY" as PurchaseWishlistItem["tier"] }),
    ]);
    expect(item).toMatchObject({ tier: "ESSENTIAL" });
  });

  it("returns no items for no data", () => {
    expect(orderWishlistItems(undefined)).toEqual([]);
  });
});

describe("countByTerm", () => {
  it("counts every item that is not SHORT_TERM as LONG_TERM", () => {
    const counts = countByTerm([
      wish({ category: "SHORT_TERM" }),
      wish({ category: "SHORT_TERM" }),
      wish({ category: "LONG_TERM" }),
    ]);
    expect(counts).toEqual({ shortCount: 2, longCount: 1 });
  });

  it("leaves bought items out: the tabs count what is still to buy", () => {
    const counts = countByTerm([
      wish({ category: "SHORT_TERM" }),
      wish({ category: "SHORT_TERM", purchased: true }),
      wish({ category: "LONG_TERM", purchased: true }),
    ]);
    expect(counts).toEqual({ shortCount: 1, longCount: 0 });
  });
});

describe("swapWithinSection", () => {
  const item = (id: string) => ({ id });
  // Global order a, x, b, c — x is hidden (other tab), b and c share a month.
  const ordered = [item("a"), item("x"), item("b"), item("c")];
  const sections = [
    { month: "2026-07", items: [item("a")] },
    { month: "2026-08", items: [item("b"), item("c")] },
  ];

  it("swaps the two items' global slots and leaves hidden items in place", () => {
    expect(swapWithinSection(ordered, sections, "c", "up")).toEqual(["a", "x", "c", "b"]);
    expect(swapWithinSection(ordered, sections, "b", "down")).toEqual(["a", "x", "c", "b"]);
  });

  it("does not cross into another month", () => {
    expect(swapWithinSection(ordered, sections, "b", "up")).toBeNull();
    expect(swapWithinSection(ordered, sections, "a", "down")).toBeNull();
  });

  it("ignores an unknown item", () => {
    expect(swapWithinSection(ordered, sections, "zz", "up")).toBeNull();
  });
});
