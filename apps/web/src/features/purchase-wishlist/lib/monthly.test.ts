import { describe, it, expect } from "vitest";
import type { PurchaseWishlistItem } from "@arcula/shared-types";
import { computeMonthlySpend, monthBar, sumTierTotals, unscheduledPlannedIn } from "./monthly";
import { makeWishlistItem } from "@/test-utils";

function item(overrides: Record<string, unknown>) {
  return makeWishlistItem(overrides) as unknown as PurchaseWishlistItem;
}

describe("computeMonthlySpend", () => {
  it("keeps apart the spend not yet scheduled as a transaction", () => {
    const months = computeMonthlySpend([
      item({ plannedDate: "2026-08-01", price: 900, transactionId: "tx-1" }),
      item({ plannedDate: "2026-08-10", price: 300 }),
    ]);
    expect(months[0]!.total).toBe(1200);
    expect(months[0]!.unscheduled).toBe(300);
  });

  it("buckets planned items by month in ascending order", () => {
    const months = computeMonthlySpend([
      item({ plannedDate: "2026-09-10", price: 100, tier: "ESSENTIAL" }),
      item({ plannedDate: "2026-08-01", price: 200, tier: "ESSENTIAL" }),
      item({ plannedDate: "2026-08-20", price: 50, tier: "LUXURY" }),
    ]);

    expect(months.map((m) => m.month)).toEqual(["2026-08", "2026-09"]);
    expect(months[0]!.total).toBe(250);
    expect(months[1]!.total).toBe(100);
  });

  it("splits each month's total by tier", () => {
    const months = computeMonthlySpend([
      item({ plannedDate: "2026-08-01", price: 200, tier: "ESSENTIAL" }),
      item({ plannedDate: "2026-08-05", price: 80, tier: "QUALITY_OF_LIFE" }),
      item({ plannedDate: "2026-08-09", price: 500, tier: "LUXURY" }),
    ]);

    expect(months[0]!.byTier).toEqual({ ESSENTIAL: 200, QUALITY_OF_LIFE: 80, LUXURY: 500 });
  });

  it("spreads an item in installments over the months it pays in", () => {
    const months = computeMonthlySpend([
      item({ plannedDate: "2026-11-15", price: 1000, installments: 3, tier: "LUXURY" }),
      item({ plannedDate: "2026-12-01", price: 200 }),
    ]);
    expect(months).toEqual([
      expect.objectContaining({ month: "2026-11", total: 333.33, fullPrice: 1000, carried: 0 }),
      expect.objectContaining({ month: "2026-12", total: 533.33, fullPrice: 200, carried: 333.33 }),
      expect.objectContaining({ month: "2027-01", total: 333.34, fullPrice: 0, carried: 333.34 }),
    ]);
    expect(months[1]!.byTier).toEqual({ ESSENTIAL: 200, QUALITY_OF_LIFE: 0, LUXURY: 333.33 });
    // Every installment adds up to the price again.
    expect(sumTierTotals(months).LUXURY).toBeCloseTo(1000, 2);
  });

  it("keeps a scheduled item in installments at its full price in its month", () => {
    const months = computeMonthlySpend([
      item({ plannedDate: "2026-11-15", price: 1000, installments: 3, transactionId: "tx-1" }),
    ]);
    expect(months).toHaveLength(1);
    expect(months[0]).toMatchObject({ total: 1000, fullPrice: 1000, unscheduled: 0 });
  });

  it("excludes purchased items", () => {
    const months = computeMonthlySpend([
      item({ plannedDate: "2026-08-01", price: 200, purchased: true }),
      item({ plannedDate: "2026-08-02", price: 30, purchased: false }),
    ]);

    expect(months).toHaveLength(1);
    expect(months[0]!.total).toBe(30);
  });

  it("treats a missing/legacy tier as ESSENTIAL", () => {
    const months = computeMonthlySpend([
      item({ plannedDate: "2026-08-01", price: 40, tier: undefined }),
    ]);
    expect(months[0]!.byTier.ESSENTIAL).toBe(40);
  });

  it("returns an empty array when there is nothing planned", () => {
    expect(computeMonthlySpend([])).toEqual([]);
    expect(computeMonthlySpend([item({ purchased: true })])).toEqual([]);
  });

  it("buckets by UTC month regardless of local timezone (no off-by-one)", () => {
    // A late-in-the-day date string must land in its own month, not the previous.
    const months = computeMonthlySpend([item({ plannedDate: "2026-08-31", price: 10 })]);
    expect(months[0]!.month).toBe("2026-08");
  });
});

describe("sumTierTotals", () => {
  it("sums tier totals across months", () => {
    const months = computeMonthlySpend([
      item({ plannedDate: "2026-08-01", price: 200, tier: "ESSENTIAL" }),
      item({ plannedDate: "2026-09-01", price: 100, tier: "ESSENTIAL" }),
      item({ plannedDate: "2026-09-02", price: 60, tier: "LUXURY" }),
    ]);
    expect(sumTierTotals(months)).toEqual({ ESSENTIAL: 300, QUALITY_OF_LIFE: 0, LUXURY: 60 });
  });
});

describe("monthBar", () => {
  const month = (total: number, unscheduled = total) => ({
    month: "2026-08",
    total,
    fullPrice: total,
    carried: 0,
    unscheduled,
    byTier: { ESSENTIAL: total, QUALITY_OF_LIFE: 0, LUXURY: 0 },
  });

  it("sizes the bar against the section scale", () => {
    expect(monthBar(month(250), 1000)).toEqual({ widthPct: 25, limitPct: null, leftover: null });
  });

  it("marks where the free money ends and what is left", () => {
    expect(monthBar(month(200), 1000, 500)).toEqual({ widthPct: 20, limitPct: 50, leftover: 300 });
  });

  it("gives a negative leftover when the month is over", () => {
    const bar = monthBar(month(800), 1000, 300);
    expect(bar.limitPct).toBe(30);
    expect(bar.leftover).toBe(-500);
  });

  it("drops the marker when the limit is past the end of the scale", () => {
    expect(monthBar(month(200), 1000, 5000).limitPct).toBeNull();
  });

  it("moves the limit past items already scheduled, which are out of the free figure", () => {
    // 900 scheduled + 300 unscheduled; 500 free after the scheduled one.
    const bar = monthBar(month(1200, 300), 2000, 500);
    expect(bar.limitPct).toBe(70);
    expect(bar.leftover).toBe(200);
  });

  it("pins the marker at the start when the month is already overspent", () => {
    expect(monthBar(month(100), 1000, -50).limitPct).toBe(0);
  });

  it("returns zero widths for an empty scale", () => {
    expect(monthBar(month(0), 0, 100)).toEqual({ widthPct: 0, limitPct: null, leftover: 100 });
  });
});

describe("unscheduledPlannedIn", () => {
  it("sums the month's items that are neither bought nor scheduled", () => {
    const items = [
      item({ price: 100, plannedDate: "2026-12-10" }),
      item({ price: 50.5, plannedDate: "2026-12-20" }),
      item({ price: 999, plannedDate: "2026-12-05", purchased: true }),
      item({ price: 999, plannedDate: "2026-12-05", transactionId: "t-1" }),
      item({ price: 999, plannedDate: "2027-01-05" }),
    ];
    expect(unscheduledPlannedIn(items, "2026-12")).toBe(150.5);
  });

  it("counts only the installment of an item in installments that falls in the month", () => {
    const items = [
      item({ price: 1200, installments: 12, plannedDate: "2026-10-10" }),
      item({ price: 100, plannedDate: "2026-12-10" }),
    ];
    expect(unscheduledPlannedIn(items, "2026-12")).toBe(200);
  });

  it("is 0 for a month with nothing planned", () => {
    expect(unscheduledPlannedIn([], "2026-12")).toBe(0);
  });
});
