"use client";

import { createPersistedValue, usePersistedValue } from "@/lib/stores/persisted-store";

export const TRANSACTION_LIST_VIEWS = ["grouped", "table"] as const;

export type TransactionListView = (typeof TRANSACTION_LIST_VIEWS)[number];

function isListView(value: string): value is TransactionListView {
  return (TRANSACTION_LIST_VIEWS as readonly string[]).includes(value);
}

const transactionListViewStore = createPersistedValue<TransactionListView>({
  key: "arcula:transactions:view",
  initial: "grouped",
  parse: (raw) => (isListView(raw) ? raw : undefined),
  serialize: (view) => view,
});

/**
 * The grouped-or-table choice on the transactions page, remembered per
 * browser, so the page opens on the view last picked.
 */
export function useTransactionListView(): [
  TransactionListView,
  (view: TransactionListView) => void,
] {
  return usePersistedValue(transactionListViewStore);
}
