import { TransactionStatus, type PurchaseWishlistItem } from "@arcula/shared-types";
import { toMonthString } from "@arcula/shared-utils";
import type { NewTransactionPrefill } from "@/lib/stores/ui-store";
import type { MonthSection } from "./move-month";

interface BoughtLike {
  purchased: boolean;
  purchasedAt: string | Date | null;
}

/**
 * The `YYYY-MM` month an item was bought in, or null when no purchase date was
 * saved. `purchasedAt` is a timestamp (the moment it was marked), not a
 * date-only column, so the month is the user's local one: a purchase marked at
 * 22:00 on the 31st in Brazil belongs to that month, not to the next one in UTC.
 */
export function boughtMonthKey(item: BoughtLike): string | null {
  if (!item.purchased || !item.purchasedAt) return null;
  return toMonthString(new Date(item.purchasedAt));
}

/**
 * Bought items split by whether they have a purchase date. Dated ones go in
 * the month they were bought; undated ones (marked before the date was saved)
 * have no month, so they stay in their own list.
 */
export function splitBought<T extends BoughtLike>(
  items: readonly T[],
): { dated: T[]; undated: T[] } {
  const dated: T[] = [];
  const undated: T[] = [];
  for (const item of items) {
    if (!item.purchased) continue;
    if (item.purchasedAt) dated.push(item);
    else undated.push(item);
  }
  return { dated, undated };
}

export interface MonthBlock<T> {
  /** Month bucket in `YYYY-MM` form. */
  month: string;
  /** Items still to buy, in the order the section gave them. */
  planned: T[];
  /** Items bought this month, oldest purchase first. */
  bought: T[];
}

/**
 * One block per month that has planned items, bought items or both, in
 * ascending month order. The planned sections are kept as they are (their
 * order drives drag-and-drop and the fit math); bought items join the month of
 * their purchase date.
 */
export function mergeBoughtIntoMonths<T extends BoughtLike>(
  sections: readonly MonthSection<T>[],
  bought: readonly T[],
): MonthBlock<T>[] {
  const blocks = new Map<string, MonthBlock<T>>();
  for (const section of sections) {
    blocks.set(section.month, { month: section.month, planned: section.items, bought: [] });
  }
  const dated = bought
    .map((item) => ({ item, month: boughtMonthKey(item), at: new Date(item.purchasedAt ?? 0) }))
    .filter((b): b is { item: T; month: string; at: Date } => b.month !== null)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  for (const { item, month } of dated) {
    const block = blocks.get(month);
    if (block) block.bought.push(item);
    else blocks.set(month, { month, planned: [], bought: [item] });
  }
  return Array.from(blocks.values()).sort((a, b) => a.month.localeCompare(b.month));
}

/**
 * A month that is over and only lists bought items starts collapsed to its
 * header: the header already says how many items and how much, and the rows
 * would push the items still to buy down the page.
 */
export function startsCollapsed(
  block: { month: string; planned: readonly unknown[] },
  currentMonth: string,
): boolean {
  return block.planned.length === 0 && block.month < currentMonth;
}

/**
 * The new-expense form's starting values for an item just marked bought: its
 * title and price, paid, on the user's local today (a date-only `YYYY-MM-DD`).
 */
export function boughtExpensePrefill(
  item: Pick<PurchaseWishlistItem, "title" | "price">,
  now: Date,
): NewTransactionPrefill {
  const day = String(now.getDate()).padStart(2, "0");
  return {
    title: item.title,
    amount: item.price,
    date: `${toMonthString(now)}-${day}`,
    status: TransactionStatus.PAID,
  };
}
