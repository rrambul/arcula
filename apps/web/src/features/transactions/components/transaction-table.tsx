"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import type { Category, Transaction, TransactionStatus } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import {
  NUMERIC_KEYS,
  buildTransactionRows,
  sortTransactionRows,
  transactionTableTotal,
  type TransactionSortKey,
} from "../lib/transaction-table";
import { TransactionTableRow, type TransactionStatusVariant } from "./transaction-table-row";
import { SortableTableHeader } from "@/components/ui/sortable-table-header";
import { useTableSort } from "@/lib/use-table-sort";

/**
 * Flat, sortable alternative to the category-grouped list: one row per
 * transaction with the totals of whatever is currently shown in the footer.
 * Rows arrive already filtered by the page's month, tab, search and selects.
 */
export function TransactionTable({
  transactions,
  categoryMap,
  statusLabel,
  statusVariant,
  pendingId,
  onEdit,
  onDelete,
  onMarkDone,
}: {
  transactions: Transaction[];
  categoryMap: Map<string, Category>;
  statusLabel: Record<TransactionStatus, string>;
  statusVariant: Record<TransactionStatus, TransactionStatusVariant>;
  /** The row whose mark-done request is in flight, if any. */
  pendingId: string | undefined;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
  onMarkDone: (tx: Transaction) => void;
}) {
  const t = useTranslations("transactions");
  const tc = useTranslations("common");
  const {
    sortKey,
    sortDir,
    toggle: toggleSort,
  } = useTableSort<TransactionSortKey>("date", "asc", NUMERIC_KEYS);

  const rows = useMemo(
    () =>
      sortTransactionRows(
        buildTransactionRows(transactions, categoryMap, tc("uncategorized")),
        sortKey,
        sortDir,
      ),
    [transactions, categoryMap, sortKey, sortDir, tc],
  );

  const total = useMemo(() => transactionTableTotal(rows), [rows]);

  const header = (
    key: TransactionSortKey,
    label: string,
    align: "left" | "right" | "center" = "left",
  ) => (
    <SortableTableHeader
      label={label}
      align={align}
      active={sortKey === key}
      direction={sortDir}
      sortLabel={t("sortBy", { column: label })}
      onClick={() => toggleSort(key)}
    />
  );

  const hasCards = rows.some((r) => r.cardName !== "");

  return (
    <div className="animate-fade-up overflow-hidden rounded-lg border">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/30 text-xs text-muted-foreground">
              {header("date", t("formDate"))}
              {header("title", t("formTitle"))}
              {header("category", t("formCategory"))}
              {hasCards && header("card", t("colCard"))}
              {header("status", t("formStatus"))}
              {header("amount", t("colAmount"), "right")}
              <th scope="col" className="px-3 py-2 text-right font-medium">
                <span className="sr-only">{t("colActions")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <TransactionTableRow
                key={row.tx.id}
                row={row}
                hasCards={hasCards}
                statusLabel={statusLabel}
                statusVariant={statusVariant}
                isUpdating={pendingId === row.tx.id}
                onEdit={onEdit}
                onDelete={onDelete}
                onMarkDone={onMarkDone}
              />
            ))}
          </tbody>
          {rows.length > 1 && (
            <tfoot>
              <tr className="border-t bg-muted/20 text-xs font-semibold">
                <th scope="row" colSpan={hasCards ? 5 : 4} className="px-3 py-2.5 text-left">
                  {t("totalsLabel", { count: rows.length })}
                </th>
                {/* Plain, like the rows: the tab already says expenses or income. */}
                <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                  {formatCurrency(total)}
                </td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
