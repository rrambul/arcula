"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatCurrency, formatDate } from "@arcula/shared-utils";
import type { InstallmentRow } from "../lib/installment-table";
import { MarkInstallmentPaidButton } from "./mark-installment-paid-button";
import { InstallmentStatusBadge } from "./installment-status";
import { InstallmentActionsMenu, type InstallmentRowActions } from "./installment-actions-menu";
import { ConfirmPurchaseButton } from "./confirm-purchase-button";
import { IconBasket as ShoppingBag } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

interface InstallmentStackedRowProps extends InstallmentRowActions {
  row: InstallmentRow;
  /** Coachmark anchor, set on the first row so the tour has a target in this view. */
  tour?: string;
}

/**
 * One purchase of the table view on a phone, where ten columns showed two:
 * title and card, then amount and progress, then the next payment and what is
 * left, with the actions always in reach.
 */
export function InstallmentStackedRow({ row: r, tour, ...actions }: InstallmentStackedRowProps) {
  const t = useTranslations("installments");
  const locale = useLocale();
  const overdue = r.nextStatus === "OVERDUE";

  return (
    <li
      data-tour={tour}
      className={cn("px-3 py-3", r.purchase.isPlanned && "bg-muted/20 text-muted-foreground")}
    >
      <div className="flex items-start gap-2">
        {r.cardColor && (
          <span
            aria-hidden
            className="mt-2 h-2 w-2 shrink-0 rounded-full ring-1 ring-black/10 dark:ring-white/20"
            style={{ backgroundColor: r.cardColor }}
          />
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <p className="flex items-center gap-1.5 font-medium">
            <span className="truncate">{r.purchase.title}</span>
            {r.purchase.isPlanned && (
              <ShoppingBag
                className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                aria-label={t("plannedBadge")}
              />
            )}
          </p>
          <p className="text-xs text-muted-foreground">
            {[
              r.cardName || t("noCreditCard"),
              `${r.purchase.numInstallments}x ${formatCurrency(r.installmentAmount)}`,
              `${r.paidCount}/${r.purchase.numInstallments}`,
            ].join(" · ")}
          </p>
        </div>
        <div className="-mr-2 -mt-2 flex shrink-0">
          {r.purchase.isPlanned && (
            <ConfirmPurchaseButton purchase={r.purchase} onConfirm={actions.onConfirm} />
          )}
          <InstallmentActionsMenu purchase={r.purchase} actions={actions} />
        </div>
      </div>
      <div className="mt-2 flex items-end justify-between gap-3 text-sm">
        {r.nextDate && r.nextId ? (
          <div className="min-w-0">
            <span className="block text-xs text-muted-foreground">{t("colNext")}</span>
            <span className="flex items-center gap-1.5">
              <span
                className={cn(
                  "whitespace-nowrap tabular-nums",
                  overdue && "font-medium text-red-700 dark:text-red-400",
                )}
              >
                {formatDate(r.nextDate, locale)}
              </span>
              {overdue && <InstallmentStatusBadge status="OVERDUE" className="text-xs" />}
              {!r.purchase.isPlanned && (
                <MarkInstallmentPaidButton
                  id={r.nextId}
                  status={r.nextStatus ?? "PLANNED"}
                  size="md"
                  label={`${r.purchase.title} ${r.nextNumber ?? 0}/${r.purchase.numInstallments}`}
                />
              )}
            </span>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">{t("completedStatus")}</span>
        )}
        {!r.isComplete && (
          <span className="shrink-0 pb-1 text-right tabular-nums">
            <span className="block text-xs text-muted-foreground">{t("remaining")}</span>
            <span className="font-medium">{formatCurrency(r.remainingAmount)}</span>
          </span>
        )}
      </div>
    </li>
  );
}
