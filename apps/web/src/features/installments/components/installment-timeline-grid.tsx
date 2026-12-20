"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import type { InstallmentPurchaseWithDetails } from "../api/use-installments";
import { getInstallmentAmount, type CreditCardLookup } from "../lib/installments";
import { buildTimeline } from "../lib/installment-timeline";
import { NoMatches, type InstallmentFilters } from "./installment-empty-states";
import { InstallmentGridCell } from "./installment-grid-cell";
import { InstallmentGridLegendItem } from "./installment-grid-legend-item";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { IconBasket as ShoppingBag, IconLayoutDashboard as LayoutGrid } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { formatMonthTick } from "@/lib/month-label";

/**
 * Purchases × months matrix: each row is an active purchase, each column a
 * month, each cell that month's installment (click to toggle paid). A footer
 * row totals the monthly commitment, so overlapping installment loads and
 * end dates are visible at a glance.
 */
export function InstallmentTimelineGrid({
  purchases,
  creditCardMap,
  currentMonth,
  filters,
  onCreateClick,
}: {
  purchases: InstallmentPurchaseWithDetails[];
  creditCardMap: CreditCardLookup;
  currentMonth: string;
  filters: InstallmentFilters;
  onCreateClick: () => void;
}) {
  const t = useTranslations("installments");
  const locale = useLocale();
  const grid = useMemo(() => buildTimeline(purchases, currentMonth), [purchases, currentMonth]);

  if (grid.rows.length === 0) {
    if (filters.active) return <NoMatches filters={filters} />;
    return (
      <EmptyState
        icon={LayoutGrid}
        title={t("noActive")}
        actionLabel={t("newInstallment")}
        onAction={onCreateClick}
      />
    );
  }

  return (
    <Card className="animate-fade-up overflow-hidden">
      <CardHeader className="pb-3">
        <CardTitle as="h2" className="text-base">
          {t("activePurchases")} ({grid.activeCount})
          {grid.plannedCount > 0 && (
            <span className="font-normal text-muted-foreground">
              {" · "}
              {t("gridPlannedCount", { count: grid.plannedCount })}
            </span>
          )}
        </CardTitle>
        <CardDescription>{t("gridNote")}</CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {/* The grid scrolls in its own box, both ways, so the month header
            and the monthly total can stick to its top and bottom edges. */}
        <div className="max-h-[70dvh] overflow-auto">
          <table className="w-full border-separate border-spacing-0 text-xs">
            <thead>
              <tr>
                <th
                  scope="col"
                  className="sticky left-0 top-0 z-30 w-44 min-w-44 border-b border-r bg-card px-4 py-2 text-left font-medium text-muted-foreground"
                >
                  {t("purchases")}
                </th>
                {grid.months.map((m, i) => (
                  <th
                    key={m}
                    scope="col"
                    className={cn(
                      "sticky top-0 z-20 min-w-[5.25rem] whitespace-nowrap border-b bg-card px-2 py-2 text-center font-medium",
                      m === currentMonth ? "text-primary" : "text-muted-foreground",
                    )}
                  >
                    {formatMonthTick(m, locale, i === 0)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.rows.map((p) => {
                const byMonth = grid.cells.get(p.id);
                const card = p.creditCardId ? creditCardMap.get(p.creditCardId) : undefined;
                return (
                  <tr key={p.id} className={cn(p.isPlanned && "text-muted-foreground")}>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 border-b border-r bg-card px-4 py-2 text-left font-normal"
                    >
                      <div className="flex items-center gap-2">
                        {card?.color && (
                          <span
                            aria-hidden
                            className="h-2 w-2 shrink-0 rounded-full ring-1 ring-black/10 dark:ring-white/20"
                            style={{ backgroundColor: card.color }}
                          />
                        )}
                        <div className="min-w-0">
                          <p className="flex max-w-36 items-center gap-1 text-xs font-medium">
                            <span className="truncate">{p.title}</span>
                            {p.isPlanned && (
                              <ShoppingBag
                                className="h-3 w-3 shrink-0"
                                aria-label={t("plannedBadge")}
                              />
                            )}
                          </p>
                          <p className="text-xs tabular-nums text-muted-foreground">
                            {p.paidCount}/{p.numInstallments} · {p.numInstallments}x{" "}
                            {formatCurrency(getInstallmentAmount(p))}
                          </p>
                        </div>
                      </div>
                    </th>
                    {grid.months.map((m) => {
                      const tx = byMonth?.get(m);
                      return (
                        <td
                          key={m}
                          className={cn(
                            "border-b p-1 text-center align-middle",
                            m === currentMonth && "bg-primary/[0.04]",
                          )}
                        >
                          {tx && p.isPlanned ? (
                            // Nothing on a planned purchase is ever paid, so its
                            // cells show the amount without the paid toggle.
                            <span
                              className="block py-2 text-xs tabular-nums"
                              title={`${p.title} · ${tx.installmentNumber ?? 0}/${p.numInstallments} · ${t("plannedBadge")}`}
                            >
                              {formatCurrency(tx.amount)}
                            </span>
                          ) : tx ? (
                            <InstallmentGridCell tx={tx} purchase={p} />
                          ) : (
                            <span aria-hidden className="text-border">
                              ·
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th
                  scope="row"
                  className="sticky bottom-0 left-0 z-30 border-r border-t bg-card px-4 py-2.5 text-left font-semibold"
                >
                  {t("monthlyTotal")}
                </th>
                {grid.months.map((m) => {
                  const total = grid.totals.get(m);
                  return (
                    <td
                      key={m}
                      className={cn(
                        "sticky bottom-0 z-20 border-t bg-card px-1 py-2.5 text-center font-semibold tabular-nums",
                        m === currentMonth ? "text-primary" : "text-foreground/80",
                      )}
                    >
                      {total ? formatCurrency(total) : ""}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-3 text-xs text-muted-foreground">
          <InstallmentGridLegendItem swatch="bg-emerald-500/70" label={t("paid")} />
          <InstallmentGridLegendItem swatch="ring-1 ring-inset ring-border" label={t("pending")} />
          <InstallmentGridLegendItem swatch="bg-red-500/60" label={t("overdue")} />
          <span className="w-full sm:ml-auto sm:w-auto">{t("gridCaption")}</span>
        </div>
      </CardContent>
    </Card>
  );
}
