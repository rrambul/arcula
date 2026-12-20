import type { PurchaseList } from "@arcula/shared-types";
import { round2 } from "@arcula/shared-utils";
import { plannedMonthKey } from "@/lib/planned-month-key";

/**
 * Whether a list has anything to plan: an R$ 0,00 entry in a month (an empty
 * list, or items with no price yet) would only add noise to the wishlist.
 */
export function hasPlannableTotal(list: Pick<PurchaseList, "total">): boolean {
  return list.total > 0;
}

/** Lists "Add to month" can pick: not yet planned into a month, and with a total to plan. */
export function plannableLists(lists: readonly PurchaseList[] | undefined): PurchaseList[] {
  return (lists ?? []).filter((list) => !list.wishlistItemId && hasPlannableTotal(list));
}

/** Item count per list id, for the wishlist's "List · 6 items" badge. */
export function itemCountByListId(lists: readonly PurchaseList[] | undefined): Map<string, number> {
  return new Map((lists ?? []).map((list) => [list.id, list.items.length]));
}

/** The `YYYY-MM` month a list is planned in, or null when it isn't. */
export function plannedMonthOf(list: Pick<PurchaseList, "plannedDate">): string | null {
  return list.plannedDate ? plannedMonthKey(list.plannedDate) : null;
}

export interface ListsOverview {
  listCount: number;
  plannedCount: number;
  /** Money still to spend across every list (total − bought). */
  toBuy: number;
  /** Items not yet ticked as bought, across every list. */
  openItems: number;
}

/** The numbers the overview's stat strip shows. */
export function listsOverview(lists: readonly PurchaseList[]): ListsOverview {
  let toBuy = 0;
  let openItems = 0;
  let plannedCount = 0;
  for (const list of lists) {
    toBuy += Math.max(0, list.total - list.boughtTotal);
    openItems += list.items.filter((i) => !i.bought).length;
    if (list.wishlistItemId) plannedCount += 1;
  }
  return { listCount: lists.length, plannedCount, toBuy: round2(toBuy), openItems };
}
