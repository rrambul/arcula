import type { PurchaseWishlistItem } from "@arcula/shared-types";
import { round2 } from "@arcula/shared-utils";
import { plannedMonthKey } from "@/lib/planned-month-key";
import { wishlistCharges } from "@/lib/wishlist-charges";
import { normalizeTier, TIER_ORDER, type WishlistTier } from "@/lib/wishlist-tiers";

export type TierTotals = Record<WishlistTier, number>;

export interface MonthlyWishlistSpend {
  /** Month bucket in `YYYY-MM` form. */
  month: string;
  /**
   * What leaves the month (sum of all tiers): the full price of items paid in
   * one go, and one installment of each item in installments.
   */
  total: number;
  /** The full price of the items planned for this month, installments or not. */
  fullPrice: number;
  /** Installments of items planned for an earlier month that fall in this one. Part of `total`. */
  carried: number;
  /** `total` split by tier. */
  byTier: TierTotals;
  /**
   * The part of `total` not yet scheduled as a transaction. A scheduled item's
   * transaction is already out of the month's allowance, so this — not
   * `total` — is what to weigh against what the month has free.
   */
  unscheduled: number;
}

function emptyTotals(): TierTotals {
  return { ESSENTIAL: 0, QUALITY_OF_LIFE: 0, LUXURY: 0 };
}

/**
 * Planned spend per month for the given wishlist items, split by tier. Purchased
 * items are excluded (they are no longer "planned"). An item in installments
 * spreads over the months it pays in (see `wishlistCharges`), so a month with
 * only installments of earlier items gets a bucket of its own. Months are
 * returned in ascending chronological order; months with nothing to pay are omitted.
 */
export function computeMonthlySpend(items: PurchaseWishlistItem[]): MonthlyWishlistSpend[] {
  const byMonth = new Map<string, MonthlyWishlistSpend>();
  const bucketFor = (month: string) => {
    let bucket = byMonth.get(month);
    if (!bucket) {
      bucket = {
        month,
        total: 0,
        fullPrice: 0,
        carried: 0,
        byTier: emptyTotals(),
        unscheduled: 0,
      };
      byMonth.set(month, bucket);
    }
    return bucket;
  };

  for (const item of items) {
    if (item.purchased) continue;
    const tier = normalizeTier(item.tier);
    bucketFor(plannedMonthKey(item.plannedDate)).fullPrice += item.price;
    for (const charge of wishlistCharges(item)) {
      const bucket = bucketFor(charge.month);
      bucket.total += charge.amount;
      bucket.byTier[tier] += charge.amount;
      if (charge.number > 1) bucket.carried += charge.amount;
      if (!item.transactionId) bucket.unscheduled += charge.amount;
    }
  }

  // Sums of installments drift by fractions of a cent; the figures are money.
  return Array.from(byMonth.values())
    .map((m) => ({
      ...m,
      total: round2(m.total),
      fullPrice: round2(m.fullPrice),
      carried: round2(m.carried),
      unscheduled: round2(m.unscheduled),
      byTier: {
        ESSENTIAL: round2(m.byTier.ESSENTIAL),
        QUALITY_OF_LIFE: round2(m.byTier.QUALITY_OF_LIFE),
        LUXURY: round2(m.byTier.LUXURY),
      },
    }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

/** Total planned spend across all months, split by tier. */
export function sumTierTotals(months: MonthlyWishlistSpend[]): TierTotals {
  const totals = emptyTotals();
  for (const m of months) {
    for (const tier of TIER_ORDER) totals[tier] += m.byTier[tier];
  }
  return totals;
}

export interface MonthBar {
  /** Bar length as a share of the section's scale, 0–100. */
  widthPct: number;
  /**
   * Where the month's free money runs out on the same scale, or null when the
   * month has no figure or the limit falls past the end of the scale.
   */
  limitPct: number | null;
  /** What stays free after the month's unscheduled items; negative when over. Null with no figure. */
  leftover: number | null;
}

/**
 * Geometry for one month's bar. `scale` is the largest month total in the section.
 *
 * The bar shows the month's whole total, scheduled items included, but a
 * scheduled item is already out of `available`. So the bar runs out of free
 * money at `available + scheduled`, not at `available`: past that point is the
 * part that doesn't fit, and it is over exactly when `unscheduled > available`.
 */
export function monthBar(m: MonthlyWishlistSpend, scale: number, available?: number): MonthBar {
  const pct = (value: number) => (scale > 0 ? (value / scale) * 100 : 0);
  if (available === undefined) return { widthPct: pct(m.total), limitPct: null, leftover: null };

  const limit = available + (m.total - m.unscheduled);
  return {
    widthPct: pct(m.total),
    limitPct: scale > 0 && limit < scale ? pct(Math.max(0, limit)) : null,
    leftover: round2(available - m.unscheduled),
  };
}

/**
 * What the month's wishlist still asks of its allowance: what items neither
 * bought nor scheduled pay in `month` — the full price of the ones paid in one
 * go, and the installment of each item in installments that falls in it. A
 * scheduled item's transaction is already in the month, so the allowance has
 * subtracted it (see `computeMonthFit`).
 */
export function unscheduledPlannedIn(items: PurchaseWishlistItem[], month: string): number {
  let sum = 0;
  for (const item of items) {
    if (item.purchased || item.transactionId) continue;
    for (const charge of wishlistCharges(item)) {
      if (charge.month === month) sum += charge.amount;
    }
  }
  return round2(sum);
}
