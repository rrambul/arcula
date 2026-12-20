import { plannedMonthKey } from "@/lib/planned-month-key";

interface WishlistItemLike {
  id: string;
  plannedDate: string | Date;
}

export interface MonthSection<T> {
  /** Month bucket in `YYYY-MM` form. */
  month: string;
  items: T[];
}

/**
 * Groups items into month sections by `plannedDate`, in ascending month order.
 * The input order (global position order) is preserved within each section.
 */
export function groupByPlannedMonth<T extends WishlistItemLike>(
  items: readonly T[],
): MonthSection<T>[] {
  const byMonth = new Map<string, T[]>();
  for (const item of items) {
    const key = plannedMonthKey(item.plannedDate);
    const bucket = byMonth.get(key);
    if (bucket) bucket.push(item);
    else byMonth.set(key, [item]);
  }
  return Array.from(byMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, sectionItems]) => ({ month, items: sectionItems }));
}

/**
 * Moves a planned date to another month keeping the day-of-month, clamped to
 * the target month's length (Jan 31 → Feb 28). Returns `YYYY-MM-DD`, which the
 * API's `z.coerce.date()` parses as UTC midnight — matching the `@db.Date`
 * column and the string-slicing in `plannedMonthKey`.
 */
export function shiftToMonth(plannedDate: string | Date, targetMonth: string): string {
  const day =
    typeof plannedDate === "string" ? Number(plannedDate.slice(8, 10)) : plannedDate.getUTCDate();
  const year = Number(targetMonth.slice(0, 4));
  const monthIndex = Number(targetMonth.slice(5, 7));
  const lastDay = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
  const clamped = Math.min(day || 1, lastDay);
  return `${targetMonth}-${String(clamped).padStart(2, "0")}`;
}

/** Drop target: another item's slot, or a month zone (section header / empty month). */
export type MonthDropTarget = { itemId: string } | { month: string };

export interface MonthDropResult {
  /** Full global id order to persist, or null when the visible order is unchanged. */
  orderedIds: string[] | null;
  /** New `YYYY-MM-DD` planned date, or null when the item stayed in its month. */
  plannedDate: string | null;
}

/**
 * Computes the outcome of dropping a wishlist item in the month-grouped view.
 *
 * `visibleSequence` is the display order (month sections flattened); it may
 * differ from global position order, but the returned `orderedIds` packs the
 * new visible sequence into the visible items' global slots, so hidden items
 * (other tab, purchased) keep their positions and the global order converges
 * to the displayed one.
 *
 * Dropping on an item takes that item's slot; dropping on a month zone appends
 * to that month's items. Returns null for no-ops or unknown ids.
 */
export function computeMonthDrop<T extends WishlistItemLike>(
  orderedItems: readonly T[],
  visibleSequence: readonly T[],
  activeId: string,
  target: MonthDropTarget,
): MonthDropResult | null {
  const active = visibleSequence.find((item) => item.id === activeId);
  if (!active) return null;
  const activeMonth = plannedMonthKey(active.plannedDate);

  let targetMonth: string;
  const withoutActive = visibleSequence.filter((item) => item.id !== activeId);
  let insertAt: number;

  if ("itemId" in target) {
    if (target.itemId === activeId) return null;
    const to = visibleSequence.findIndex((item) => item.id === target.itemId);
    const dropTarget = visibleSequence[to];
    if (!dropTarget) return null;
    targetMonth = plannedMonthKey(dropTarget.plannedDate);
    // Take the drop target's slot (same splice semantics as dnd-kit's arrayMove).
    insertAt = to;
  } else {
    targetMonth = target.month;
    // Append to the end of the target month (sections are month-ascending).
    const month = targetMonth;
    const idx = withoutActive.findIndex((item) => plannedMonthKey(item.plannedDate) > month);
    insertAt = idx === -1 ? withoutActive.length : idx;
  }

  const newSequence = withoutActive.slice();
  newSequence.splice(insertAt, 0, active);

  const sequenceChanged = newSequence.some((item, i) => item.id !== visibleSequence[i]?.id);
  const plannedDate =
    targetMonth !== activeMonth ? shiftToMonth(active.plannedDate, targetMonth) : null;
  if (!sequenceChanged && !plannedDate) return null;

  let orderedIds: string[] | null = null;
  if (sequenceChanged) {
    const visibleIds = new Set(visibleSequence.map((item) => item.id));
    let nextVisible = 0;
    orderedIds = orderedItems.map((item) =>
      // newSequence holds exactly the visible items, so it never runs out here.
      visibleIds.has(item.id) ? (newSequence[nextVisible++] ?? item).id : item.id,
    );
  }

  return { orderedIds, plannedDate };
}
