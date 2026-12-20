"use client";

import { useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { formatCurrency, formatDate } from "@arcula/shared-utils";
import type { InstallmentPurchaseWithDetails } from "../api/use-installments";
import {
  getCompletionDate,
  getInstallmentAmount,
  getNextPendingInstallment,
  getPaidAmount,
  isPurchaseComplete,
} from "../lib/installments";
import { hasOverdueInstallment } from "../lib/installment-overview";
import { MarkInstallmentPaidButton } from "./mark-installment-paid-button";
import { InstallmentStatusBadge, InstallmentStatusIcon } from "./installment-status";
import { InstallmentActionsMenu, type InstallmentRowActions } from "./installment-actions-menu";
import { ConfirmPurchaseButton } from "./confirm-purchase-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  IconCalendarMonth as CalendarDays,
  IconChevronDown as ChevronDown,
  IconChevronUp as ChevronUp,
  IconCreditCard as CreditCard,
  IconBasket as ShoppingBag,
  IconTarget as Target,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";

/** The coachmark anchor on the first purchase of the table or the cards. */
export const FIRST_PURCHASE_TOUR = "installments-card";

export function InstallmentCard({
  purchase,
  creditCard,
  dataTour,
  ...actions
}: InstallmentRowActions & {
  purchase: InstallmentPurchaseWithDetails;
  creditCard?: { name: string; color: string | null };
  dataTour?: string;
}) {
  const t = useTranslations("installments");
  const locale = useLocale();
  const format = useFormatter();
  const [expanded, setExpanded] = useState(false);
  const transactions = purchase.transactions;
  const paidCount = purchase.paidCount;
  const isComplete = isPurchaseComplete(purchase);
  const progressPercent =
    purchase.numInstallments > 0 ? Math.round((paidCount / purchase.numInstallments) * 100) : 0;
  const isOverdue = hasOverdueInstallment(purchase);
  const remainingAmount = purchase.totalAmount - getPaidAmount(purchase);
  const completionDate = getCompletionDate(purchase);
  const nextPending = getNextPendingInstallment(transactions);
  const Caret = expanded ? ChevronUp : ChevronDown;

  return (
    <Card
      data-tour={dataTour}
      className={cn("relative overflow-hidden", purchase.isPlanned && "border-dashed bg-muted/20")}
    >
      <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
        <div className="min-w-0 space-y-1.5">
          <CardTitle as="h2" className="truncate text-base leading-tight">
            {purchase.title}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-1.5">
            {creditCard && (
              <Badge variant="outline" className="gap-1 text-xs font-normal">
                {creditCard.color ? (
                  <span
                    aria-hidden
                    className="h-2 w-2 rounded-full ring-1 ring-black/10 dark:ring-white/20"
                    style={{ backgroundColor: creditCard.color }}
                  />
                ) : (
                  <CreditCard aria-hidden className="h-3 w-3" />
                )}
                {creditCard.name}
              </Badge>
            )}
            <Badge variant={isComplete ? "default" : "secondary"} className="text-xs">
              {paidCount}/{purchase.numInstallments}
            </Badge>
            {purchase.isPlanned && (
              <Badge variant="outline" className="gap-1 border-dashed text-xs font-normal">
                <ShoppingBag className="h-3 w-3" />
                {t("plannedBadge")}
              </Badge>
            )}
            {isOverdue && <InstallmentStatusBadge status="OVERDUE" className="text-xs" />}
          </div>
        </div>
        <div className="-mr-2 -mt-2 flex shrink-0">
          {purchase.isPlanned && (
            <ConfirmPurchaseButton purchase={purchase} onConfirm={actions.onConfirm} />
          )}
          <InstallmentActionsMenu purchase={purchase} actions={actions} />
        </div>
      </CardHeader>

      <CardContent className="space-y-3 pt-0">
        {/* Amounts */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-xs text-muted-foreground">{t("totalLabel")}</p>
            <p className="text-sm font-semibold">{formatCurrency(purchase.totalAmount)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("perInstallmentLabel")}</p>
            <p className="text-sm font-semibold">
              {purchase.numInstallments}x {formatCurrency(getInstallmentAmount(purchase))}
            </p>
          </div>
        </div>

        {/* Progress */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">
              {isComplete
                ? t("completedStatus")
                : t("amountRemaining", { amount: formatCurrency(remainingAmount) })}
            </span>
            <span className="font-medium tabular-nums">
              {format.number(progressPercent / 100, { style: "percent" })}
            </span>
          </div>
          <Progress
            value={progressPercent}
            indicatorClassName={isComplete ? "bg-green-600" : "bg-blue-600"}
          />
        </div>

        {/* Key dates */}
        <div className="flex flex-col gap-1.5 text-xs">
          {!isComplete && nextPending && (
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <CalendarDays className="h-3 w-3 shrink-0" />
              <span>
                {t("nextInstallment", {
                  number: nextPending.installmentNumber ?? 0,
                  total: purchase.numInstallments,
                  date: formatDate(new Date(nextPending.date), locale),
                })}
              </span>
            </div>
          )}
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Target className="h-3 w-3 shrink-0" />
            <span>
              {isComplete ? t("completedStatus") : t("estCompletion")}{" "}
              {formatDate(completionDate, locale)}
            </span>
          </div>
        </div>

        {purchase.description && (
          <p className="text-xs text-muted-foreground italic">{purchase.description}</p>
        )}

        {/* Expandable timeline */}
        {transactions.length > 0 && (
          <div className="border-t pt-2">
            <button
              type="button"
              aria-expanded={expanded}
              className="flex w-full items-center justify-between rounded px-1 py-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
              onClick={() => setExpanded(!expanded)}
            >
              <span>{t("paymentTimeline")}</span>
              <Caret className="h-3.5 w-3.5" />
            </button>
            {expanded && (
              <div className="mt-2 space-y-0.5">
                {transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between rounded px-2 py-1.5 text-xs transition-colors hover:bg-muted/50"
                  >
                    <div className="flex items-center gap-2">
                      <InstallmentStatusIcon status={tx.status} className="h-3.5 w-3.5" />
                      <span className="tabular-nums text-muted-foreground">
                        {tx.installmentNumber}/{purchase.numInstallments}
                      </span>
                      <span className="text-muted-foreground">
                        {formatDate(new Date(tx.date), locale)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <InstallmentStatusBadge status={tx.status} className="h-5 px-1.5 text-xs" />
                      <span className="tabular-nums font-medium">{formatCurrency(tx.amount)}</span>
                      {/* A planned purchase's parcelas can't be paid until it's confirmed. */}
                      {!purchase.isPlanned && (
                        <MarkInstallmentPaidButton id={tx.id} status={tx.status} />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
