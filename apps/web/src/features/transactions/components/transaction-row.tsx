"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Transaction } from "@arcula/shared-types";
import { TransactionStatus, TransactionType } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import { STATUS_VARIANT, canMarkDone, linkedSource, rowAmountTone } from "../lib/transactions";
import { TransactionTitleTags } from "./transaction-title-tags";
import { TransactionLinkedOpenLink } from "./transaction-linked-open-link";
import { formatDayMonth } from "@/lib/month-label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  IconCircleCheck as CheckCircle,
  IconCreditCard as CreditCardIcon,
  IconPencil as Pencil,
  IconTrash as Trash2,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";

const ACTION_SIZE = "h-11 w-11 sm:h-8 sm:w-8";

/** One transaction inside a category group of the grouped view. */
export function TransactionRow({
  transaction: tx,
  statusLabel,
  isUpdating,
  onEdit,
  onDelete,
  onMarkDone,
}: {
  transaction: Transaction;
  statusLabel: Record<TransactionStatus, string>;
  /** This row's own mark-done request is in flight. */
  isUpdating: boolean;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
  onMarkDone: (tx: Transaction) => void;
}) {
  const t = useTranslations("transactions");
  const tc = useTranslations("common");
  const locale = useLocale();
  const markable = canMarkDone(tx);
  // A row an investment or a goal deposit wrote is changed where it came from.
  const linked = linkedSource(tx) !== null;
  const markDoneLabel =
    tx.type === TransactionType.RECEIVABLE ? t("markAsReceived") : t("markAsPaid");

  return (
    <div className="flex flex-col gap-2 border-b px-4 py-3 transition-colors last:border-b-0 hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <p className="min-w-0 truncate text-sm font-medium">{tx.title}</p>
          <TransactionTitleTags transaction={tx} />
        </div>
        {tx.tags.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {tx.tags.map((tag) => (
              <Badge key={tag} variant="outline" className="text-xs font-normal">
                {tag}
              </Badge>
            ))}
          </div>
        )}
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
          <span className="tabular-nums">{formatDayMonth(tx.date, locale)}</span>
          {tx.creditCardName && (
            <span className="inline-flex items-center gap-1">
              <CreditCardIcon aria-hidden className="size-3.5 shrink-0" />
              <span className="sr-only">{t("colCard")}:</span>
              {tx.creditCardName}
            </span>
          )}
        </p>
        {tx.installmentIsPlanned && (
          <p className="mt-0.5 text-xs text-muted-foreground">{t("plannedPurchaseHint")}</p>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 sm:justify-end sm:gap-3">
        <div className="flex items-center gap-2">
          <Badge variant={STATUS_VARIANT[tx.status]}>{statusLabel[tx.status]}</Badge>
          <span
            className={cn(
              "whitespace-nowrap text-sm font-semibold tabular-nums sm:min-w-[7.5rem] sm:text-right",
              rowAmountTone(tx),
            )}
          >
            {formatCurrency(tx.amount)}
          </span>
        </div>
        <div className="flex shrink-0 gap-1">
          {/* The check keeps its slot when the row can't be marked done, so the
              amounts and badges line up down the list. */}
          {markable ? (
            <Button
              variant="ghost"
              size="icon"
              className={ACTION_SIZE}
              aria-label={`${markDoneLabel}: ${tx.title}`}
              title={markDoneLabel}
              onClick={() => onMarkDone(tx)}
              disabled={isUpdating}
            >
              <CheckCircle className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            </Button>
          ) : (
            <span aria-hidden className={cn(ACTION_SIZE, "hidden sm:block")} />
          )}
          {linked ? (
            <TransactionLinkedOpenLink transaction={tx} />
          ) : (
            <Button
              variant="ghost"
              size="icon"
              className={ACTION_SIZE}
              aria-label={`${tc("edit")}: ${tx.title}`}
              onClick={() => onEdit(tx)}
            >
              <Pencil className="h-4 w-4" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className={ACTION_SIZE}
            aria-label={`${tc("delete")}: ${tx.title}`}
            onClick={() => onDelete(tx)}
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      </div>
    </div>
  );
}
