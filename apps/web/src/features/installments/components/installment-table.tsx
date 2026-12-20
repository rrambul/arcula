"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import type { InstallmentPurchaseWithDetails } from "../api/use-installments";
import {
  DESC_FIRST_KEYS,
  buildInstallmentRows,
  installmentTableTotals,
  overdueRowsFirst,
  sortInstallmentRows,
  type InstallmentSortKey,
} from "../lib/installment-table";
import { InstallmentTableRow } from "./installment-table-row";
import { InstallmentStackedRow } from "./installment-stacked-row";
import type { InstallmentRowActions } from "./installment-actions-menu";
import { SortableTableHeader } from "@/components/ui/sortable-table-header";
import { SortHeaderButton, ariaSort } from "@/components/ui/sort-header-button";
import { useTableSort } from "@/lib/use-table-sort";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * Dense one-row-per-purchase view of the installment plans: the same data the
 * cards show, sortable by any column and totalled in the footer, for when you
 * want to compare plans instead of reading them one by one. Rows come in
 * already filtered by the active tab.
 */
export function InstallmentTable({
  purchases,
  creditCardMap,
  pinOverdue = false,
  firstRowTour,
  ...actions
}: InstallmentRowActions & {
  purchases: InstallmentPurchaseWithDetails[];
  creditCardMap: Map<string, { name: string; color: string | null }>;
  /** Puts the purchases with a late parcela on top, whatever the column sort. */
  pinOverdue?: boolean;
  /** Coachmark anchor for the first row, so the tour has a target in this view. */
  firstRowTour?: string;
}) {
  const t = useTranslations("installments");
  // Newest purchase first, matching the order the API and the card view use.
  const {
    sortKey,
    sortDir,
    toggle: toggleSort,
  } = useTableSort<InstallmentSortKey>("created", "desc", DESC_FIRST_KEYS);

  const rows = useMemo(() => {
    const sorted = sortInstallmentRows(
      buildInstallmentRows(purchases, creditCardMap),
      sortKey,
      sortDir,
    );
    return pinOverdue ? overdueRowsFirst(sorted) : sorted;
  }, [purchases, creditCardMap, sortKey, sortDir, pinOverdue]);

  const totals = useMemo(() => installmentTableTotals(rows), [rows]);
  const isMobile = useIsMobile();

  // On a phone ten columns showed two, so each row stacks instead.
  if (isMobile) {
    return (
      <ul className="animate-fade-up divide-y overflow-hidden rounded-lg border">
        {rows.map((r, i) => (
          <InstallmentStackedRow
            key={r.purchase.id}
            row={r}
            tour={i === 0 ? firstRowTour : undefined}
            {...actions}
          />
        ))}
      </ul>
    );
  }

  const header = (
    key: InstallmentSortKey,
    label: string,
    align: "left" | "right" | "center" = "left",
    className?: string,
  ) => (
    <SortableTableHeader
      label={label}
      align={align}
      active={sortKey === key}
      direction={sortDir}
      sortLabel={t("sortBy", { column: label })}
      onClick={() => toggleSort(key)}
      className={cn("px-2", className)}
    />
  );

  return (
    <div className="animate-fade-up overflow-hidden rounded-lg border">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/30 text-xs text-muted-foreground">
              {header("title", t("colPurchase"))}
              {header("card", t("colCard"))}
              {/* Total and per-installment share one column; each still sorts. */}
              <th
                scope="col"
                aria-sort={
                  sortKey === "total" || sortKey === "installment"
                    ? ariaSort(true, sortDir)
                    : "none"
                }
                className="px-2 py-2 text-right font-medium"
              >
                <div className="flex flex-col items-end">
                  {(["total", "installment"] as const).map((key) => {
                    const label = key === "total" ? t("totalLabel") : t("perInstallmentLabel");
                    return (
                      <SortHeaderButton
                        key={key}
                        label={label}
                        align="right"
                        active={sortKey === key}
                        direction={sortDir}
                        sortLabel={t("sortBy", { column: label })}
                        onClick={() => toggleSort(key)}
                      />
                    );
                  })}
                </div>
              </th>
              {header("progress", t("colProgress"), "left")}
              {header("remaining", t("remaining"), "right")}
              {header("next", t("colNext"), "left")}
              {header("completion", t("estCompletion"), "left")}
              {header("created", t("colCreated"), "left", "hidden 2xl:table-cell")}
              <th scope="col" className="px-2 py-2 text-right font-medium">
                <span className="sr-only">{t("colActions")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <InstallmentTableRow
                key={r.purchase.id}
                row={r}
                tour={i === 0 ? firstRowTour : undefined}
                {...actions}
              />
            ))}
          </tbody>
          {rows.length > 1 && (
            <tfoot>
              <tr className="border-t bg-muted/20 text-xs font-semibold">
                <th scope="row" className="px-2 py-2.5 text-left">
                  {t("totalsLabel")}
                </th>
                <td />
                <td className="whitespace-nowrap px-2 py-2.5 text-right tabular-nums">
                  <span className="block">{formatCurrency(totals.total)}</span>
                  <span className="block">
                    {formatCurrency(totals.monthly)}
                    <span className="font-normal text-muted-foreground">{t("perMonthShort")}</span>
                  </span>
                </td>
                <td />
                <td className="px-2 py-2.5 text-right tabular-nums">
                  {formatCurrency(totals.remaining)}
                </td>
                <td colSpan={2} />
                <td className="hidden 2xl:table-cell" />
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
