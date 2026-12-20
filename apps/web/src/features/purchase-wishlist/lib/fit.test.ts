import { describe, it, expect } from "vitest";
import {
  availableByMonth,
  carriedByMonth,
  computeMonthFit,
  fitByMonth,
  fitByPurchaseList,
  hasUsableAllowance,
  monthFitLine,
  purchaseListEntryMonths,
} from "./fit";
import type { MonthlyAllowance, PurchaseWishlistItem } from "@arcula/shared-types";

const item = (id: string, price: number) => ({ id, price }) as PurchaseWishlistItem;
const allowance = (over: Partial<MonthlyAllowance> = {}) =>
  ({ expectedIncome: 20000, stillAvailable: 5000, ...over }) as MonthlyAllowance;

describe("computeMonthFit", () => {
  it("charges each item against what the ones above it left", () => {
    const fit = computeMonthFit(
      [item("a", 2000), item("b", 2000), item("c", 2000)],
      allowance({ stillAvailable: 5000 }),
    );

    expect(fit.byItem.get("a")).toMatchObject({ fits: true, remainingAfter: 3000, shortfall: 0 });
    expect(fit.byItem.get("b")).toMatchObject({ fits: true, remainingAfter: 1000, shortfall: 0 });
    // The third one is the same price as the first, and no longer fits.
    expect(fit.byItem.get("c")).toMatchObject({
      fits: false,
      remainingAfter: -1000,
      shortfall: 1000,
    });
  });

  it("reports the month's own totals", () => {
    const fit = computeMonthFit(
      [item("a", 1200), item("b", 800)],
      allowance({ stillAvailable: 5000 }),
    );

    expect(fit.available).toBe(5000);
    expect(fit.planned).toBe(2000);
    expect(fit.leftover).toBe(3000);
  });

  it("does not charge a scheduled item twice: its transaction is already out of stillAvailable", () => {
    const scheduled = { ...item("s", 3000), transactionId: "tx-1" } as PurchaseWishlistItem;
    // stillAvailable 5000 is what is left after the scheduled 3000 transaction.
    const fit = computeMonthFit([scheduled, item("a", 4000)], allowance({ stillAvailable: 5000 }));

    expect(fit.byItem.get("a")).toMatchObject({ fits: true, remainingAfter: 1000 });
    expect(fit.byItem.has("s")).toBe(false);
    expect(fit.planned).toBe(4000);
    expect(fit.leftover).toBe(1000);
  });

  it("goes negative for a month that is over its allowance", () => {
    const fit = computeMonthFit([item("a", 6000)], allowance({ stillAvailable: 5000 }));
    expect(fit.leftover).toBe(-1000);
  });

  it("treats an item that lands exactly on zero as fitting", () => {
    const fit = computeMonthFit([item("a", 5000)], allowance({ stillAvailable: 5000 }));
    expect(fit.byItem.get("a")).toMatchObject({ fits: true, remainingAfter: 0 });
  });

  it("keeps cents from drifting across a chain of items", () => {
    const fit = computeMonthFit([item("a", 0.1), item("b", 0.2)], allowance({ stillAvailable: 1 }));
    expect(fit.byItem.get("b")?.remainingAfter).toBe(0.7);
  });

  it("fits nothing once the month is already overspent", () => {
    const fit = computeMonthFit([item("a", 10)], allowance({ stillAvailable: -500 }));
    expect(fit.byItem.get("a")).toMatchObject({ fits: false, shortfall: 510 });
  });

  it("handles a month with no items", () => {
    const fit = computeMonthFit([], allowance({ stillAvailable: 5000 }));
    expect(fit.planned).toBe(0);
    expect(fit.leftover).toBe(5000);
    expect(fit.byItem.size).toBe(0);
  });
});

describe("hasUsableAllowance", () => {
  it("rejects a month with no expected income", () => {
    // A distant month with nothing recorded would call every item unaffordable,
    // which says something about the data, not about the purchase.
    expect(hasUsableAllowance(allowance({ expectedIncome: 0 }))).toBe(false);
  });

  it("rejects a month that was never fetched", () => {
    expect(hasUsableAllowance(undefined)).toBe(false);
  });

  it("accepts a month with income", () => {
    expect(hasUsableAllowance(allowance())).toBe(true);
  });
});

describe("availableByMonth", () => {
  it("keeps what each month with income has free, and skips months without income", () => {
    const map = availableByMonth(
      new Map([
        ["2026-07", allowance({ stillAvailable: 3000 })],
        ["2026-08", allowance({ expectedIncome: 0, stillAvailable: 900 })],
      ]),
    );
    expect([...map]).toEqual([["2026-07", 3000]]);
  });
});

describe("fitByMonth", () => {
  it("measures each section against its own month's allowance", () => {
    const map = fitByMonth(
      [
        { month: "2026-07", items: [item("a", 1000)] },
        { month: "2026-08", items: [item("b", 4000)] },
        { month: "2026-09", items: [item("c", 10)] },
      ],
      new Map([
        ["2026-07", allowance({ stillAvailable: 5000 })],
        ["2026-08", allowance({ stillAvailable: 3000 })],
        ["2026-09", allowance({ expectedIncome: 0 })],
      ]),
    );
    expect(map.get("2026-07")?.leftover).toBe(4000);
    expect(map.get("2026-08")?.byItem.get("b")).toMatchObject({ fits: false, shortfall: 1000 });
    // No income recorded, and no allowance fetched: no fit to show.
    expect(map.has("2026-09")).toBe(false);
    expect(map.has("2026-10")).toBe(false);
  });
});

describe("monthFitLine", () => {
  it("splits the month total into what is still to buy and what is already scheduled", () => {
    const scheduled = { ...item("s", 640), transactionId: "tx-1" } as PurchaseWishlistItem;
    const fit = computeMonthFit(
      [item("a", 1200), item("b", 1890), scheduled],
      allowance({ stillAvailable: 2290 }),
    );
    // 1200 + 1890 + 640 = 3730 in the month; 640 is out of stillAvailable already.
    expect(monthFitLine(fit, 3730)).toEqual({
      available: 2290,
      toBuy: 3090,
      carried: 0,
      scheduled: 640,
      leftover: -800,
    });
  });

  it("shows no scheduled amount when nothing is scheduled", () => {
    const fit = computeMonthFit([item("a", 100)], allowance({ stillAvailable: 500 }));
    expect(monthFitLine(fit, 100)).toMatchObject({ toBuy: 100, scheduled: 0, leftover: 400 });
  });
});

describe("fitByPurchaseList", () => {
  // The API sends plannedDate as an ISO string, as here.
  const entry = (
    over: Omit<Partial<PurchaseWishlistItem>, "plannedDate"> & { plannedDate?: string },
  ) =>
    ({
      price: 0,
      position: 0,
      purchased: false,
      category: "SHORT_TERM",
      plannedDate: "2027-01-10T00:00:00.000Z",
      transactionId: null,
      purchaseListId: null,
      ...over,
    }) as unknown as PurchaseWishlistItem;

  it("charges a list's entry after the items above it in its month and term", () => {
    const items = [
      entry({ id: "a", price: 1500, position: 0 }),
      entry({ id: "list", price: 1000, position: 1, purchaseListId: "pl-1" }),
      // Long term and bought items don't take from the short-term month.
      entry({ id: "long", price: 9000, position: 2, category: "LONG_TERM" }),
      entry({ id: "bought", price: 9000, position: 3, purchased: true }),
    ];
    const fits = fitByPurchaseList(
      items,
      new Map([["2027-01", allowance({ stillAvailable: 2000 })]]),
    );
    expect(fits.get("pl-1")).toEqual({
      charge: 1000,
      fits: false,
      remainingAfter: -500,
      shortfall: 500,
    });
  });

  it("has no answer for a month without a usable allowance", () => {
    const items = [entry({ id: "list", price: 1000, purchaseListId: "pl-1" })];
    expect(fitByPurchaseList(items, new Map()).size).toBe(0);
  });

  it("lists the months the entries sit in", () => {
    const items = [
      entry({ id: "list", purchaseListId: "pl-1", plannedDate: "2027-03-01T00:00:00.000Z" }),
      entry({ id: "plain" }),
      entry({ id: "done", purchaseListId: "pl-2", purchased: true }),
    ];
    expect(purchaseListEntryMonths(items)).toEqual(["2027-03"]);
  });
});

describe("items in installments", () => {
  const parcelado = (id: string, price: number, installments: number, plannedDate: string) =>
    ({
      id,
      price,
      installments,
      plannedDate,
      transactionId: null,
    }) as unknown as PurchaseWishlistItem;

  it("charges only the first installment against the planned month", () => {
    const fit = computeMonthFit(
      [parcelado("a", 1200, 10, "2027-01-05"), item("b", 300)],
      allowance({ stillAvailable: 500 }),
    );
    expect(fit.byItem.get("a")).toMatchObject({ charge: 120, fits: true, remainingAfter: 380 });
    expect(fit.byItem.get("b")).toMatchObject({ charge: 300, fits: true, remainingAfter: 80 });
    expect(fit.planned).toBe(420);
  });

  it("charges a scheduled item at its full price: scheduling records one expense", () => {
    const scheduled = { ...parcelado("s", 1200, 10, "2027-01-05"), transactionId: "tx-1" };
    const fit = computeMonthFit([scheduled], allowance({ stillAvailable: 500 }));
    expect(fit.planned).toBe(0);
  });

  it("carries the later installments into the months after, before that month's own items", () => {
    const sections = [
      { month: "2027-01", items: [parcelado("a", 900, 3, "2027-01-05")] },
      { month: "2027-02", items: [item("b", 400)] },
    ];
    const fits = fitByMonth(
      sections,
      new Map([
        ["2027-01", allowance({ stillAvailable: 1000 })],
        ["2027-02", allowance({ stillAvailable: 600 })],
      ]),
    );
    const feb = fits.get("2027-02")!;
    expect(feb.carried).toBe(300);
    expect(feb.planned).toBe(700);
    expect(feb.leftover).toBe(-100);
    expect(feb.byItem.get("b")).toMatchObject({ fits: false, remainingAfter: -100 });
    expect(monthFitLine(feb, 700)).toEqual({
      available: 600,
      toBuy: 400,
      carried: 300,
      scheduled: 0,
      leftover: -100,
    });
  });

  it("lists the carried installments by month", () => {
    const carried = carriedByMonth([
      { items: [parcelado("a", 1000, 3, "2027-11-20")] },
      { items: [{ ...parcelado("s", 600, 2, "2027-11-01"), transactionId: "tx-1" }] },
    ]);
    // 1000 / 3: the last one absorbs the cent.
    expect(Object.fromEntries(carried)).toEqual({ "2027-12": 333.33, "2028-01": 333.34 });
  });
});
