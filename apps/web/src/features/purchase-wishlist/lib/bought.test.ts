import { describe, it, expect } from "vitest";
import { TransactionStatus } from "@arcula/shared-types";
import {
  boughtExpensePrefill,
  boughtMonthKey,
  mergeBoughtIntoMonths,
  splitBought,
  startsCollapsed,
} from "./bought";

const item = (id: string, over: { purchased?: boolean; purchasedAt?: string | null } = {}) => ({
  id,
  purchased: over.purchased ?? true,
  purchasedAt: over.purchasedAt === undefined ? "2026-05-10T12:00:00.000Z" : over.purchasedAt,
});

describe("boughtMonthKey", () => {
  it("returns the month of the purchase date", () => {
    expect(boughtMonthKey(item("a", { purchasedAt: "2026-05-10T12:00:00.000Z" }))).toBe("2026-05");
  });

  it("returns null when the item has no purchase date", () => {
    expect(boughtMonthKey(item("a", { purchasedAt: null }))).toBeNull();
  });

  it("returns null when the item is not bought", () => {
    expect(boughtMonthKey(item("a", { purchased: false }))).toBeNull();
  });
});

describe("splitBought", () => {
  it("splits bought items by whether they have a purchase date", () => {
    const dated = item("dated");
    const undated = item("undated", { purchasedAt: null });
    const planned = item("planned", { purchased: false, purchasedAt: null });
    expect(splitBought([dated, undated, planned])).toEqual({
      dated: [dated],
      undated: [undated],
    });
  });
});

describe("mergeBoughtIntoMonths", () => {
  it("adds bought items to the month that already has planned items", () => {
    const p = item("p", { purchased: false, purchasedAt: null });
    const b = item("b", { purchasedAt: "2026-05-10T12:00:00.000Z" });
    expect(mergeBoughtIntoMonths([{ month: "2026-05", items: [p] }], [b])).toEqual([
      { month: "2026-05", planned: [p], bought: [b] },
    ]);
  });

  it("makes a month for bought items alone and keeps months in order", () => {
    const p = item("p", { purchased: false, purchasedAt: null });
    const b = item("b", { purchasedAt: "2026-03-10T12:00:00.000Z" });
    expect(mergeBoughtIntoMonths([{ month: "2026-08", items: [p] }], [b])).toEqual([
      { month: "2026-03", planned: [], bought: [b] },
      { month: "2026-08", planned: [p], bought: [] },
    ]);
  });

  it("lists a month's bought items oldest purchase first", () => {
    const late = item("late", { purchasedAt: "2026-05-20T12:00:00.000Z" });
    const early = item("early", { purchasedAt: "2026-05-02T12:00:00.000Z" });
    const [block] = mergeBoughtIntoMonths([], [late, early]);
    expect(block?.bought.map((b) => b.id)).toEqual(["early", "late"]);
  });

  it("leaves out bought items with no purchase date", () => {
    expect(mergeBoughtIntoMonths([], [item("a", { purchasedAt: null })])).toEqual([]);
  });
});

describe("startsCollapsed", () => {
  it("collapses a past month with only bought items", () => {
    expect(startsCollapsed({ month: "2026-05", planned: [] }, "2026-07")).toBe(true);
  });

  it("keeps the current month open", () => {
    expect(startsCollapsed({ month: "2026-07", planned: [] }, "2026-07")).toBe(false);
  });

  it("keeps a past month open when it still has planned items", () => {
    expect(startsCollapsed({ month: "2026-05", planned: [{}] }, "2026-07")).toBe(false);
  });
});

describe("boughtExpensePrefill", () => {
  it("starts a paid expense with the item's title and price, on the local today", () => {
    // 22:30 on the 15th, local time: still the 15th for the user.
    const now = new Date(2026, 11, 15, 22, 30);
    expect(boughtExpensePrefill({ title: "Chair", price: 1890 }, now)).toEqual({
      title: "Chair",
      amount: 1890,
      date: "2026-12-15",
      status: TransactionStatus.PAID,
    });
  });
});
