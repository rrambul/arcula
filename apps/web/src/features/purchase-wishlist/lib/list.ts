import type { PurchaseWishlistItem } from "@arcula/shared-types";
import type { MonthDropTarget, MonthSection } from "./move-month";
import { normalizeTier } from "@/lib/wishlist-tiers";

/** Prefix for the droppable ids of month zones (section headers, empty month). */
export const MONTH_DROP_PREFIX = "month-drop:";

/** The droppable id of a month zone. */
export function monthDropId(month: string): string {
  return `${MONTH_DROP_PREFIX}${month}`;
}

/** The `YYYY-MM` month a droppable id points at, or null when it is an item id. */
export function parseMonthDropId(id: string | number): string | null {
  const overId = String(id);
  return overId.startsWith(MONTH_DROP_PREFIX) ? overId.slice(MONTH_DROP_PREFIX.length) : null;
}

/** What an item was dropped on: a month zone, or another item's slot. */
export function toMonthDropTarget(id: string | number): MonthDropTarget {
  const overId = String(id);
  const month = parseMonthDropId(overId);
  return month !== null ? { month } : { itemId: overId };
}

/** Sum of the items' prices, in list order. */
export function sumPrices(items: readonly { price: number }[]): number {
  return items.reduce((sum, i) => sum + i.price, 0);
}

/** All items, normalized, in global position order. */
export function orderWishlistItems(
  items: readonly PurchaseWishlistItem[] | undefined,
): PurchaseWishlistItem[] {
  const base = items ?? [];
  // Map an unknown stored tier to a known one and sort by global position
  const normalized = base.map((i) => ({ ...i, tier: normalizeTier(i.tier) }));
  return normalized.slice().sort((a, b) => a.position - b.position);
}

/**
 * Item counts for the two tabs: what is still to buy, so a bought item no longer
 * counts. Every item that is not SHORT_TERM counts as LONG_TERM.
 */
export function countByTerm(items: readonly PurchaseWishlistItem[]): {
  shortCount: number;
  longCount: number;
} {
  const open = items.filter((i) => !i.purchased);
  const shortCount = open.filter((i) => i.category === "SHORT_TERM").length;
  return { shortCount, longCount: open.length - shortCount };
}

/**
 * Up/down arrows move within the item's month section; the swap happens on
 * the two items' global slots so hidden items keep their positions.
 * Returns the full global id order to persist, or null when there is nothing to swap.
 */
export function swapWithinSection<T extends { id: string }>(
  orderedItems: readonly T[],
  sections: readonly MonthSection<T>[],
  itemId: string,
  direction: "up" | "down",
): string[] | null {
  const section = sections.find((s) => s.items.some((i) => i.id === itemId));
  if (!section) return null;
  const sectionIndex = section.items.findIndex((i) => i.id === itemId);
  const targetItem = section.items[direction === "up" ? sectionIndex - 1 : sectionIndex + 1];
  if (!targetItem) return null;

  const reordered = orderedItems.slice();
  const currentIdx = reordered.findIndex((i) => i.id === itemId);
  const targetIdx = reordered.findIndex((i) => i.id === targetItem.id);
  const current = reordered[currentIdx];
  const target = reordered[targetIdx];
  if (current === undefined || target === undefined) return null;

  reordered[currentIdx] = target;
  reordered[targetIdx] = current;
  return reordered.map((i) => i.id);
}
