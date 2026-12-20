"use client";

import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import { TransactionViewToggle, type TransactionView } from "./transaction-view-toggle";

/**
 * The list's heading row: the tab's name as the section heading, what the
 * filters leave on screen (count and total, the grouped view's equivalent of
 * the table footer), and the grouped/table switch.
 */
export function TransactionListToolbar({
  title,
  filtered,
  view,
  onViewChange,
}: {
  title: string;
  /** Count and total of the rows shown, when filters narrow the list. */
  filtered: { count: number; total: number } | null;
  view: TransactionView;
  onViewChange: (view: TransactionView) => void;
}) {
  const t = useTranslations("transactions");

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        {/* On a phone the tab right above already names the list. */}
        <h2 className="sr-only text-base font-semibold sm:not-sr-only">{title}</h2>
        {filtered && (
          <p className="text-sm tabular-nums text-muted-foreground" aria-live="polite">
            {t("filteredTotal", {
              count: filtered.count,
              amount: formatCurrency(filtered.total),
            })}
          </p>
        )}
      </div>
      <TransactionViewToggle value={view} onChange={onViewChange} />
    </div>
  );
}
