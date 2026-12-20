import { TransactionStatus, TransactionType } from "@arcula/shared-types";
import type { Transaction } from "@arcula/shared-types";

export type TypeFilter = "ALL" | TransactionType;

/** What the month's transaction list is narrowed by. */
export interface TransactionFilters {
  type: TypeFilter;
  /** Matched against the title, case-insensitively. */
  search: string;
  status: TransactionStatus | null;
  creditCardId: string | null;
}

export const DEFAULT_TRANSACTION_FILTERS: TransactionFilters = {
  type: "ALL",
  search: "",
  status: null,
  creditCardId: null,
};

/** True once the money moved: paid (expense) or received (income). */
export function isRealized(status: TransactionStatus): boolean {
  return status === TransactionStatus.PAID || status === TransactionStatus.RECEIVED;
}

/** The rows that pass every active filter. */
export function filterTransactions(
  rows: Transaction[],
  filters: TransactionFilters,
): Transaction[] {
  const query = filters.search.trim().toLowerCase();
  return rows.filter((t) => {
    if (filters.type !== "ALL" && t.type !== filters.type) return false;
    if (filters.status !== null && t.status !== filters.status) return false;
    if (filters.creditCardId !== null && t.creditCardId !== filters.creditCardId) return false;
    if (query && !t.title.toLowerCase().includes(query)) return false;
    return true;
  });
}

/** Every still-unpaid charge on a card — the bill to pay. Empty while no card is picked. */
export function unpaidOnCard(rows: Transaction[], creditCardId: string | null): Transaction[] {
  if (creditCardId === null) return [];
  return rows.filter((t) => t.creditCardId === creditCardId && !isRealized(t.status));
}
