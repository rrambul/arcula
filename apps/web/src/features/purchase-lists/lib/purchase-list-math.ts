import type { PurchaseList, PurchaseListItem } from "@arcula/shared-types";
import { round2 } from "@arcula/shared-utils";
import type { UpdatePurchaseListItemInput } from "@arcula/shared-validators";

type PricedItem = Pick<PurchaseListItem, "unitPrice" | "quantity">;

/** What one row costs: unit price × quantity, in cents-safe money. */
export function lineTotal(item: PricedItem): number {
  return round2(item.unitPrice * item.quantity);
}

/** The list's total and the part already ticked as bought — the same sums the API sends. */
export function listTotals(items: readonly (PricedItem & { bought: boolean })[]): {
  total: number;
  boughtTotal: number;
} {
  let total = 0;
  let boughtTotal = 0;
  for (const item of items) {
    const line = lineTotal(item);
    total += line;
    if (item.bought) boughtTotal += line;
  }
  return { total: round2(total), boughtTotal: round2(boughtTotal) };
}

export interface ListProgress {
  itemCount: number;
  boughtCount: number;
  /** Share of the total's money already bought, 0–100. */
  percent: number;
  /** Money still to spend: total − bought. */
  remaining: number;
}

/**
 * How far along a list is. Measured in money, not rows, so ticking off the
 * sofa moves the bar more than ticking off the napkins. A list whose items are
 * all free still reads 100% once every item is bought.
 */
export function listProgress(
  list: Pick<PurchaseList, "items" | "total" | "boughtTotal">,
): ListProgress {
  const itemCount = list.items.length;
  const boughtCount = list.items.filter((i) => i.bought).length;
  let percent: number;
  if (list.total > 0) percent = Math.round((list.boughtTotal / list.total) * 100);
  else percent = itemCount > 0 && boughtCount === itemCount ? 100 : 0;
  return {
    itemCount,
    boughtCount,
    percent: Math.min(100, Math.max(0, percent)),
    remaining: round2(Math.max(0, list.total - list.boughtTotal)),
  };
}

/**
 * The list with one item patched and its totals recomputed — the optimistic
 * cache value while the server applies the same change.
 */
export function applyItemPatch(
  list: PurchaseList,
  itemId: string,
  patch: UpdatePurchaseListItemInput,
): PurchaseList {
  if (!list.items.some((i) => i.id === itemId)) return list;
  // A key the patch leaves undefined is "no change"; null clears a text field.
  const keep = <T>(next: T | undefined, current: T): T => (next === undefined ? current : next);
  const items = list.items.map((item) =>
    item.id === itemId
      ? {
          ...item,
          name: keep(patch.name, item.name),
          unitPrice: keep(patch.unitPrice, item.unitPrice),
          quantity: keep(patch.quantity, item.quantity),
          bought: keep(patch.bought, item.bought),
          store: keep(patch.store, item.store),
          link: keep(patch.link, item.link),
          notes: keep(patch.notes, item.notes),
        }
      : item,
  );
  return { ...list, items, ...listTotals(items) };
}

/** The list with its items in `orderedIds` order (ids it doesn't know are ignored). */
export function reorderItems(list: PurchaseList, orderedIds: readonly string[]): PurchaseList {
  const byId = new Map(list.items.map((item) => [item.id, item]));
  const ordered: PurchaseListItem[] = [];
  orderedIds.forEach((id) => {
    const item = byId.get(id);
    if (!item) return;
    ordered.push({ ...item, position: ordered.length });
    byId.delete(id);
  });
  // Anything the order left out keeps its place at the end.
  byId.forEach((item) => ordered.push({ ...item, position: ordered.length }));
  return { ...list, items: ordered };
}

/**
 * The full id order after moving one item a step up or down, or null when it
 * can't move (already first/last, or not in the list).
 */
export function moveItemOrder(
  items: readonly Pick<PurchaseListItem, "id">[],
  itemId: string,
  direction: "up" | "down",
): string[] | null {
  const index = items.findIndex((i) => i.id === itemId);
  if (index < 0) return null;
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= items.length) return null;
  const ids = items.map((i) => i.id);
  const [moved] = ids.splice(index, 1);
  if (moved === undefined) return null;
  ids.splice(target, 0, moved);
  return ids;
}

/**
 * The items in the order to show them: as listed, or with the bought ones after
 * the rest when `boughtLast` is on. Only the view changes; positions stay.
 */
export function itemsForView<T extends Pick<PurchaseListItem, "bought">>(
  items: readonly T[],
  boughtLast: boolean,
): T[] {
  if (!boughtLast) return items.slice();
  return [...items.filter((i) => !i.bought), ...items.filter((i) => i.bought)];
}

/**
 * The full id order after a step up or down as the user sees it, or null when
 * the item can't move. With `boughtLast` on, an item steps past its nearest
 * neighbor of the same bought state (the one shown next to it), and only those
 * two swap positions.
 */
export function moveInView(
  items: readonly Pick<PurchaseListItem, "id" | "bought">[],
  itemId: string,
  direction: "up" | "down",
  boughtLast: boolean,
): string[] | null {
  if (!boughtLast) return moveItemOrder(items, itemId, direction);
  const index = items.findIndex((i) => i.id === itemId);
  const item = items[index];
  if (!item) return null;
  const step = direction === "up" ? -1 : 1;
  let target = index + step;
  while (items[target] && items[target]?.bought !== item.bought) target += step;
  const neighbor = items[target];
  if (!neighbor) return null;
  const ids = items.map((i) => i.id);
  ids[index] = neighbor.id;
  ids[target] = item.id;
  return ids;
}

/** How many items are still to buy. */
export function openItemCount(items: readonly Pick<PurchaseListItem, "bought">[]): number {
  return items.filter((i) => !i.bought).length;
}

/** The list with every item ticked bought — the optimistic value of "mark all as bought". */
export function markAllBought(list: PurchaseList): PurchaseList {
  const items = list.items.map((item) => (item.bought ? item : { ...item, bought: true }));
  return { ...list, items, ...listTotals(items) };
}
