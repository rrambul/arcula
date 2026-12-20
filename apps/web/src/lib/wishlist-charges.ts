import type { PurchaseWishlistItem } from "@arcula/shared-types";
import { buildInstallmentSchedule, toUtcMonth } from "@arcula/shared-utils";
import { plannedMonthKey } from "@/lib/planned-month-key";

/** One month's payment of a wishlist item. */
export interface WishlistCharge {
  /** Month bucket in `YYYY-MM` form. */
  month: string;
  amount: number;
  /** 1-based: 1 is the planned month, 2 the month after, … */
  number: number;
  /** How many payments the item makes in all. */
  count: number;
}

/** The API sends `plannedDate` as an ISO string; the shared type says Date. Both are read. */
type ChargeableItem = Pick<PurchaseWishlistItem, "price" | "installments" | "transactionId"> & {
  plannedDate: string | Date;
};

/**
 * The months an item's money leaves in, and how much each time. An item in
 * installments pays one installment a month from its planned month on, split
 * the way the installments module splits a purchase (the last one absorbs the
 * rounding), so the parts always add up to the price.
 *
 * A scheduled item is one payment at the full price in its planned month:
 * scheduling records a single expense for the whole price, and the month's
 * allowance has already subtracted exactly that.
 */
export function wishlistCharges(item: ChargeableItem): WishlistCharge[] {
  const month = plannedMonthKey(item.plannedDate);
  const count = chargeCount(item);
  if (count === 1) return [{ month, amount: item.price, number: 1, count }];

  const firstDate = new Date(`${month}-01T00:00:00.000Z`);
  return buildInstallmentSchedule(item.price, count, firstDate).map((parcela) => ({
    month: toUtcMonth(parcela.date),
    amount: parcela.amount,
    number: parcela.number,
    count,
  }));
}

/** How many payments the item makes: its installments, or 1 once it is scheduled. */
function chargeCount(item: Pick<ChargeableItem, "installments" | "transactionId">): number {
  const { installments } = item;
  return !item.transactionId && Number.isInteger(installments) && installments > 1
    ? installments
    : 1;
}

/**
 * What the item pays in its planned month: the first installment, or the full
 * price. The same amount `wishlistCharges` gives first, without the date.
 */
export function firstWishlistCharge(
  item: Pick<ChargeableItem, "price" | "installments" | "transactionId">,
): number {
  const count = chargeCount(item);
  return count === 1 ? item.price : Math.round((item.price / count) * 100) / 100;
}
