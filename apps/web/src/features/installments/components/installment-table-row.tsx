"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatCurrency, formatDate } from "@arcula/shared-utils";
import type { InstallmentRow } from "../lib/installment-table";
import { MarkInstallmentPaidButton } from "./mark-installment-paid-button";
import { InstallmentStatusBadge } from "./installment-status";
import { InstallmentActionsMenu, type InstallmentRowActions } from "./installment-actions-menu";
import { ConfirmPurchaseButton } from "./confirm-purchase-button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { IconCreditCard as CreditCard, IconBasket as ShoppingBag } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

interface InstallmentTableRowProps extends InstallmentRowActions {
  row: InstallmentRow;
  /** Coachmark anchor, set on the first row so the tour has a target in this view. */
  tour?: string;
}

/** One purchase in the installment table. */
export function InstallmentTableRow({ row: r, tour, ...actions }: InstallmentTableRowProps) {
  const t = useTranslations("installments");
  const locale = useLocale();

  return (
    <tr
      data-tour={tour}
      className={cn(
        "border-b transition-colors last:border-0 hover:bg-muted/40",
        r.purchase.isPlanned && "bg-muted/20 text-muted-foreground",
      )}
    >
      <th scope="row" className="max-w-52 px-2 py-2 text-left font-normal">
        <div className="flex items-center gap-2">
          {r.cardColor && (
            <span
              aria-hidden
              className="h-2 w-2 shrink-0 rounded-full ring-1 ring-black/10 dark:ring-white/20"
              style={{ backgroundColor: r.cardColor }}
            />
          )}
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 truncate font-medium">
              {r.purchase.title}
              {r.purchase.isPlanned && (
                <ShoppingBag
                  className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                  aria-label={t("plannedBadge")}
                />
              )}
            </p>
            {r.purchase.description && (
              <p className="truncate text-xs text-muted-foreground">{r.purchase.description}</p>
            )}
          </div>
        </div>
      </th>
      <td className="px-2 py-2">
        {r.cardName ? (
          <Badge variant="outline" className="gap-1 whitespace-nowrap text-xs font-normal">
            <CreditCard className="h-3 w-3" />
            {r.cardName}
          </Badge>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>
      <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">
        <span className="block">{formatCurrency(r.purchase.totalAmount)}</span>
        <span className="block text-xs text-muted-foreground">
          {t("inInstallmentsOf", {
            count: r.purchase.numInstallments,
            amount: formatCurrency(r.installmentAmount),
          })}
        </span>
      </td>
      <td className="px-2 py-2">
        <div className="flex min-w-16 items-center gap-2">
          <Progress
            value={r.progressPercent}
            indicatorClassName={r.isComplete ? "bg-green-600" : "bg-blue-600"}
            className="h-1.5 flex-1"
          />
          <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
            {r.paidCount}/{r.purchase.numInstallments}
          </span>
        </div>
      </td>
      <td
        className={cn(
          "px-2 py-2 text-right tabular-nums",
          r.isComplete ? "text-muted-foreground" : "font-medium",
        )}
      >
        {r.isComplete ? "—" : formatCurrency(r.remainingAmount)}
      </td>
      <td className="px-2 py-2">
        {r.nextDate && r.nextId ? (
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                "whitespace-nowrap tabular-nums",
                r.nextStatus === "OVERDUE" && "font-medium text-red-700 dark:text-red-400",
              )}
            >
              {formatDate(r.nextDate, locale)}
            </span>
            {r.nextStatus === "OVERDUE" ? (
              <InstallmentStatusBadge status="OVERDUE" className="text-xs" />
            ) : (
              <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                {r.nextNumber ?? 0}/{r.purchase.numInstallments}
              </span>
            )}
            {/* A planned purchase's parcelas can't be paid until it's confirmed. */}
            {!r.purchase.isPlanned && (
              <MarkInstallmentPaidButton
                id={r.nextId}
                status={r.nextStatus ?? "PLANNED"}
                label={`${r.purchase.title} ${r.nextNumber ?? 0}/${r.purchase.numInstallments}`}
              />
            )}
          </div>
        ) : (
          <Badge variant="default" className="text-xs">
            {t("completedStatus")}
          </Badge>
        )}
      </td>
      <td className="whitespace-nowrap px-2 py-2 tabular-nums text-muted-foreground">
        {formatDate(r.completionDate, locale)}
      </td>
      <td className="hidden whitespace-nowrap px-2 py-2 tabular-nums text-muted-foreground 2xl:table-cell">
        {formatDate(r.createdAt, locale)}
      </td>
      <td className="px-2 py-2">
        <div className="flex justify-end gap-0.5">
          {r.purchase.isPlanned && (
            <ConfirmPurchaseButton purchase={r.purchase} onConfirm={actions.onConfirm} />
          )}
          <InstallmentActionsMenu purchase={r.purchase} actions={actions} />
        </div>
      </td>
    </tr>
  );
}
