import type { PurchaseWishlistItem } from "@arcula/shared-types";
import type { MonthlyAllowance } from "@arcula/shared-types";
import { round2 } from "@arcula/shared-utils";
import { plannedMonthKey } from "@/lib/planned-month-key";
import { firstWishlistCharge, wishlistCharges } from "@/lib/wishlist-charges";
import { groupByPlannedMonth } from "./move-month";
import { orderWishlistItems } from "./list";

export interface ItemFit {
  /** What the item takes from its month: the full price, or its first installment. */
  charge: number;
  /** The item's charge still sits inside what the month has left. */
  fits: boolean;
  /** What remains of the month's allowance once this item is bought. Negative when it doesn't fit. */
  remainingAfter: number;
  /** How much the item overshoots by; 0 when it fits. */
  shortfall: number;
}

export interface MonthFit {
  /** What the month has free to spend, after commitments and what's already spent. */
  available: number;
  /**
   * What the month's unscheduled items take from it: `carried`, then each
   * item's full price or first installment.
   */
  planned: number;
  /** Installments of unscheduled items planned for an earlier month that fall in this one. */
  carried: number;
  /** available − planned. Negative when the month's list doesn't all fit. */
  leftover: number;
  /** Per unscheduled item, keyed by item id. Scheduled items have no entry. */
  byItem: Map<string, ItemFit>;
}

/**
 * Whether each item in a month still fits what's free to spend that month.
 *
 * Items are charged against the allowance **in the order they're listed**, each
 * consuming what the ones above it left — which is what makes the answer
 * actionable: the same R$800 item fits at the top of the month and doesn't at
 * the bottom, and reordering the list is how you decide which ones survive.
 * Judging every item against the full allowance independently would call a
 * whole month of purchases affordable when only the first one is.
 *
 * `allowance.stillAvailable` already nets out fixed costs, the monthly aporte,
 * goal deposits and what's been spent, so a wishlist item is measured against
 * money that is genuinely free — not against the balance it will "probably"
 * leave behind.
 *
 * An item already scheduled as a transaction (`transactionId`) is skipped: that
 * transaction is in the month already, so `stillAvailable` has subtracted it.
 * Charging its price again would count it twice. The projection skips these
 * items for the same reason.
 *
 * An item in installments takes only its first installment here. `carried` is
 * what earlier months' items still pay in this month: it is charged first,
 * since those purchases come before anything this month adds.
 */
export function computeMonthFit(
  items: PurchaseWishlistItem[],
  allowance: MonthlyAllowance,
  carried = 0,
): MonthFit {
  const available = allowance.stillAvailable;
  let remaining = Math.round((available - carried) * 100) / 100;
  let planned = carried;
  const byItem = new Map<string, ItemFit>();

  for (const item of items) {
    if (item.transactionId) continue;
    const charge = firstWishlistCharge(item);
    planned += charge;
    const remainingAfter = Math.round((remaining - charge) * 100) / 100;
    byItem.set(item.id, {
      charge,
      fits: remainingAfter >= 0,
      remainingAfter,
      shortfall: remainingAfter < 0 ? Math.abs(remainingAfter) : 0,
    });
    remaining = remainingAfter;
  }

  return {
    available,
    planned: Math.round(planned * 100) / 100,
    carried: round2(carried),
    leftover: Math.round((available - planned) * 100) / 100,
    byItem,
  };
}

/**
 * A month with no expected income has no allowance worth showing — either it's
 * far enough out that nothing is recorded yet, or the income simply isn't
 * entered. Calling every item "doesn't fit" there would be a statement about
 * missing data, not about the purchase.
 */
export function hasUsableAllowance(
  allowance: MonthlyAllowance | undefined,
): allowance is MonthlyAllowance {
  return allowance !== undefined && allowance.expectedIncome > 0;
}

/** What each month has free, for the summary card at the top of the page. */
export function availableByMonth(
  allowanceByMonth: ReadonlyMap<string, MonthlyAllowance>,
): Map<string, number> {
  const map = new Map<string, number>();
  for (const [month, allowance] of allowanceByMonth) {
    if (hasUsableAllowance(allowance)) map.set(month, allowance.stillAvailable);
  }
  return map;
}

/**
 * What the sections' unscheduled items in installments still pay in later
 * months, keyed by `YYYY-MM`: every installment after the first.
 */
export function carriedByMonth(
  sections: readonly { items: PurchaseWishlistItem[] }[],
): Map<string, number> {
  const map = new Map<string, number>();
  for (const section of sections) {
    for (const item of section.items) {
      if (item.transactionId) continue;
      for (const charge of wishlistCharges(item)) {
        if (charge.number === 1) continue;
        map.set(charge.month, (map.get(charge.month) ?? 0) + charge.amount);
      }
    }
  }
  return map;
}

/** The fit of every month section that has a usable allowance, keyed by `YYYY-MM`. */
export function fitByMonth(
  sections: readonly { month: string; items: PurchaseWishlistItem[] }[],
  allowanceByMonth: ReadonlyMap<string, MonthlyAllowance>,
): Map<string, MonthFit> {
  const carried = carriedByMonth(sections);
  const map = new Map<string, MonthFit>();
  for (const section of sections) {
    const allowance = allowanceByMonth.get(section.month);
    if (!hasUsableAllowance(allowance)) continue;
    map.set(
      section.month,
      computeMonthFit(section.items, allowance, carried.get(section.month) ?? 0),
    );
  }
  return map;
}

/** The figures a month header spells out, so its numbers add up on screen. */
export interface MonthFitLine {
  /** What the month has free to spend. */
  available: number;
  /**
   * Items of this month not yet scheduled: their full price, or the first
   * installment of one in installments.
   */
  toBuy: number;
  /** Installments of earlier months' items that fall in this month. */
  carried: number;
  /**
   * Items already scheduled as a transaction. Part of the month's total, but
   * `available` has already taken them off, so they are shown apart.
   */
  scheduled: number;
  /** available − toBuy − carried. Negative when the month's list doesn't all fit. */
  leftover: number;
}

/**
 * Splits a month's total into what is still to buy, what earlier items still
 * pay in it and what is already scheduled, next to the fit's own figures. No
 * new math: `toBuy` and `carried` make up the fit's `planned`, `leftover` is
 * the fit's, and `scheduled` is the rest of the total. `monthTotal` is what
 * leaves the month (`MonthlyWishlistSpend.total`), not the sum of full prices.
 */
export function monthFitLine(fit: MonthFit, monthTotal: number): MonthFitLine {
  return {
    available: fit.available,
    toBuy: round2(fit.planned - fit.carried),
    carried: fit.carried,
    scheduled: Math.max(0, round2(monthTotal - fit.planned)),
    leftover: fit.leftover,
  };
}

const TERMS = ["SHORT_TERM", "LONG_TERM"] as const;

/**
 * The fit of each purchase list's wishlist entry, keyed by the list's id, worked
 * out exactly as the wishlist page does: per term tab, per month, items still to
 * buy in list order. A list page uses it to say whether its entry fits.
 */
export function fitByPurchaseList(
  items: readonly PurchaseWishlistItem[],
  allowanceByMonth: ReadonlyMap<string, MonthlyAllowance>,
): Map<string, ItemFit> {
  const open = orderWishlistItems(items).filter((i) => !i.purchased);
  const result = new Map<string, ItemFit>();
  for (const term of TERMS) {
    const termItems = open.filter((i) => i.category === term);
    const fits = fitByMonth(groupByPlannedMonth(termItems), allowanceByMonth);
    for (const item of termItems) {
      if (!item.purchaseListId) continue;
      const fit = fits.get(plannedMonthKey(item.plannedDate))?.byItem.get(item.id);
      if (fit) result.set(item.purchaseListId, fit);
    }
  }
  return result;
}

/** The months the purchase lists' entries sit in, for the allowance request. */
export function purchaseListEntryMonths(items: readonly PurchaseWishlistItem[]): string[] {
  return items
    .filter((i) => i.purchaseListId && !i.purchased)
    .map((i) => plannedMonthKey(i.plannedDate));
}
