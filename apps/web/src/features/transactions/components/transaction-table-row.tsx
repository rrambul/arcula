"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Transaction, TransactionStatus } from "@arcula/shared-types";
import { TransactionType } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import { canMarkDone, linkedSource, rowAmountTone } from "../lib/transactions";
import type { TransactionRow } from "../lib/transaction-table";
import { TransactionTitleTags } from "./transaction-title-tags";
import { TransactionLinkedOpenLink } from "./transaction-linked-open-link";
import { formatDayMonth } from "@/lib/month-label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  IconCircleCheck as CheckCircle,
  IconPencil as Pencil,
  IconTrash as Trash2,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";

export type TransactionStatusVariant =
  "default" | "success" | "warning" | "destructive" | "secondary" | "outline";

interface TransactionTableRowProps {
  row: TransactionRow;
  /** Whether the table shows the card column (only when some row has a card). */
  hasCards: boolean;
  statusLabel: Record<TransactionStatus, string>;
  statusVariant: Record<TransactionStatus, TransactionStatusVariant>;
  isUpdating: boolean;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
  onMarkDone: (tx: Transaction) => void;
}

/** One transaction in the flat table. */
export function TransactionTableRow({
  row: { tx, categoryName, categoryColor, cardName },
  hasCards,
  statusLabel,
  statusVariant,
  isUpdating,
  onEdit,
  onDelete,
  onMarkDone,
}: TransactionTableRowProps) {
  const t = useTranslations("transactions");
  const tc = useTranslations("common");
  const locale = useLocale();
  const markable = canMarkDone(tx);
  const income = tx.type === TransactionType.RECEIVABLE;
  // A row an investment or a goal deposit wrote is changed where it came from.
  const linked = linkedSource(tx) !== null;

  return (
    <tr className="group border-b transition-colors last:border-0 hover:bg-muted/40">
      <td className="whitespace-nowrap px-3 py-2 tabular-nums text-muted-foreground">
        {formatDayMonth(tx.date, locale)}
      </td>
      <th scope="row" className="max-w-64 px-3 py-2 text-left font-normal">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="min-w-0 truncate font-medium">{tx.title}</span>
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
      </th>
      <td className="px-3 py-2">
        <span className="flex items-center gap-2">
          {categoryColor && (
            <span
              aria-hidden
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: categoryColor }}
            />
          )}
          <span className="truncate">{categoryName}</span>
        </span>
      </td>
      {hasCards && (
        <td className="px-3 py-2 text-muted-foreground">
          {cardName || <span className="text-muted-foreground">—</span>}
        </td>
      )}
      <td className="px-3 py-2">
        <Badge variant={statusVariant[tx.status]}>{statusLabel[tx.status]}</Badge>
      </td>
      <td
        className={cn(
          "whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums",
          rowAmountTone(tx),
        )}
      >
        {formatCurrency(tx.amount)}
      </td>
      <td className="px-3 py-2">
        {/* Dimmed until hover on a mouse; a touch screen has no hover, so there
            the actions stay fully visible. */}
        <div className="flex justify-end gap-0.5 transition-opacity focus-within:opacity-100 group-hover:opacity-100 sm:opacity-60 [@media(hover:none)]:opacity-100">
          {markable && (
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 sm:h-7 sm:w-7"
              aria-label={`${income ? t("markAsReceived") : t("markAsPaid")}: ${tx.title}`}
              disabled={isUpdating}
              onClick={() => onMarkDone(tx)}
            >
              <CheckCircle className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
            </Button>
          )}
          {linked ? (
            <TransactionLinkedOpenLink transaction={tx} className="sm:h-7 sm:whitespace-nowrap" />
          ) : (
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 sm:h-7 sm:w-7"
              aria-label={`${tc("edit")}: ${tx.title}`}
              onClick={() => onEdit(tx)}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11 text-destructive sm:h-7 sm:w-7"
            aria-label={`${tc("delete")}: ${tx.title}`}
            onClick={() => onDelete(tx)}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </td>
    </tr>
  );
}
