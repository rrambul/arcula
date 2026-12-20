import { describe, it, expect } from "vitest";
import {
  hasPlannableTotal,
  itemCountByListId,
  listsOverview,
  plannableLists,
  plannedMonthOf,
} from "./lists";
import { makePurchaseList, makePurchaseListItem } from "@/test-utils";

describe("plannableLists", () => {
  it("keeps the lists with no wishlist entry", () => {
    const open = makePurchaseList({ id: "open", total: 100 });
    const planned = makePurchaseList({ id: "planned", total: 100, wishlistItemId: "entry" });
    expect(plannableLists([open, planned]).map((l) => l.id)).toEqual(["open"]);
  });

  it("leaves out a list with nothing to plan yet", () => {
    const empty = makePurchaseList({ id: "empty", total: 0, items: [] });
    expect(plannableLists([empty])).toEqual([]);
  });

  it("is empty before the lists load", () => {
    expect(plannableLists(undefined)).toEqual([]);
  });
});

describe("hasPlannableTotal", () => {
  it("is true only for a list that costs something", () => {
    expect(hasPlannableTotal({ total: 0 })).toBe(false);
    expect(hasPlannableTotal({ total: 12.5 })).toBe(true);
  });
});

describe("itemCountByListId", () => {
  it("maps each list to its item count", () => {
    const list = makePurchaseList({ id: "l", items: [makePurchaseListItem()] });
    expect(itemCountByListId([list]).get("l")).toBe(1);
    expect(itemCountByListId(undefined).size).toBe(0);
  });
});

describe("plannedMonthOf", () => {
  it("reads the month of the entry's date in UTC", () => {
    expect(plannedMonthOf({ plannedDate: "2027-03-01T00:00:00.000Z" as never })).toBe("2027-03");
    expect(plannedMonthOf({ plannedDate: new Date(Date.UTC(2027, 2, 1)) })).toBe("2027-03");
  });

  it("is null for a list that isn't planned", () => {
    expect(plannedMonthOf({ plannedDate: null })).toBeNull();
  });
});

describe("listsOverview", () => {
  it("adds up what's left to buy, the open items and the planned lists", () => {
    const lists = [
      makePurchaseList({
        wishlistItemId: "entry",
        items: [
          makePurchaseListItem({ unitPrice: 100, bought: true }),
          makePurchaseListItem({ unitPrice: 20, quantity: 2 }),
        ],
      }),
      makePurchaseList({ items: [makePurchaseListItem({ unitPrice: 0.1 })] }),
    ];
    expect(listsOverview(lists)).toEqual({
      listCount: 2,
      plannedCount: 1,
      toBuy: 40.1,
      openItems: 2,
    });
  });
});
