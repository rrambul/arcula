import type { Category, Transaction } from "@arcula/shared-types";
import { TransactionStatus } from "@arcula/shared-types";
import type { SortDirection } from "@/components/ui/sortable-table-header";

/** Row shaping, sorting and the total behind the flat transaction table. */

export type TransactionSortKey = "date" | "title" | "category" | "card" | "status" | "amount";

/** Columns that read best highest-first when sorted for the first time. */
export const NUMERIC_KEYS: TransactionSortKey[] = ["amount"];

/** Status order for sorting: what still needs attention comes first. */
const STATUS_RANK: Record<TransactionStatus, number> = {
  [TransactionStatus.OVERDUE]: 0,
  [TransactionStatus.PLANNED]: 1,
  [TransactionStatus.PAID]: 2,
  [TransactionStatus.RECEIVED]: 2,
};

export interface TransactionRow {
  tx: Transaction;
  categoryName: string;
  categoryColor: string | null;
  cardName: string;
  timestamp: number;
}

/** One row per transaction, with the category and card resolved for display and sorting. */
export function buildTransactionRows(
  transactions: Transaction[],
  categoryMap: Map<string, Category>,
  uncategorizedLabel: string,
): TransactionRow[] {
  return transactions.map((tx) => {
    const category = categoryMap.get(tx.categoryId);
    return {
      tx,
      categoryName: category?.name ?? uncategorizedLabel,
      categoryColor: category?.color ?? null,
      cardName: tx.creditCardName ?? "",
      timestamp: new Date(tx.date).getTime(),
    };
  });
}

/** The rows ordered by a column. Returns a new array. */
export function sortTransactionRows(
  rows: TransactionRow[],
  sortKey: TransactionSortKey,
  sortDir: SortDirection,
): TransactionRow[] {
  const dir = sortDir === "asc" ? 1 : -1;
  const byDate = (a: TransactionRow, b: TransactionRow) => a.timestamp - b.timestamp;
  return [...rows].sort((a, b) => {
    let diff = 0;
    switch (sortKey) {
      case "date":
        diff = byDate(a, b);
        break;
      case "title":
        diff = a.tx.title.localeCompare(b.tx.title);
        break;
      case "category":
        diff = a.categoryName.localeCompare(b.categoryName);
        break;
      case "card":
        diff = a.cardName.localeCompare(b.cardName);
        break;
      case "status":
        diff = STATUS_RANK[a.tx.status] - STATUS_RANK[b.tx.status];
        break;
      case "amount":
        diff = a.tx.amount - b.tx.amount;
        break;
    }
    // Ties fall back to the chronological order the list is read in.
    return diff !== 0 ? diff * dir : byDate(a, b);
  });
}

/** What the rows shown add up to. */
export function transactionTableTotal(rows: TransactionRow[]): number {
  return rows.reduce((sum, r) => sum + r.tx.amount, 0);
}
