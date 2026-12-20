"use client";

import { useTranslations } from "next-intl";
import type { MonthlySummary, Transaction } from "@arcula/shared-types";
import { TransactionType } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import {
  IconAlertTriangleFilled as AlertTriangle,
  IconCircleCheck as CheckCircle,
} from "@tabler/icons-react";
import { overdueOf, stillPending } from "../lib/transactions";

/**
 * One line under the totals that answers "is anything late, and what is
 * still to settle?". A late count is a button that shows those rows (on the
 * right tab, filtered to overdue); the rest is plain text.
 */
export function TransactionStatusLine({
  transactions,
  summary,
  onShowOverdue,
}: {
  /** Every transaction of the month, both types. */
  transactions: Transaction[] | undefined;
  summary: MonthlySummary | undefined;
  onShowOverdue: (type: TransactionType) => void;
}) {
  const t = useTranslations("transactions");
  if (!transactions?.length || !summary) return null;

  const lateExpenses = overdueOf(transactions, TransactionType.EXPENSE);
  const lateIncome = overdueOf(transactions, TransactionType.RECEIVABLE);
  const { toPay, toReceive } = stillPending(summary.plannedVsRealized);

  const late = [
    { type: TransactionType.EXPENSE, tally: lateExpenses, key: "overdueBills" },
    { type: TransactionType.RECEIVABLE, tally: lateIncome, key: "overdueIncome" },
  ].filter(({ tally }) => tally.count > 0);

  if (!late.length && toPay <= 0 && toReceive <= 0) {
    return (
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <CheckCircle aria-hidden className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
        {t("allSettled")}
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
      {late.map(({ type, tally, key }) => (
        <button
          key={type}
          type="button"
          onClick={() => onShowOverdue(type)}
          className="-mx-1 inline-flex min-h-8 items-center gap-1.5 rounded px-1 font-medium text-red-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-red-400"
        >
          <AlertTriangle aria-hidden className="h-4 w-4 shrink-0" />
          <span className="tabular-nums">
            {t(key, { count: tally.count, amount: formatCurrency(tally.total) })}
          </span>
        </button>
      ))}
      {toPay > 0 && (
        <span className="tabular-nums text-muted-foreground">
          {t("stillToPay", { amount: formatCurrency(toPay) })}
        </span>
      )}
      {toReceive > 0 && (
        <span className="tabular-nums text-muted-foreground">
          {t("stillToReceive", { amount: formatCurrency(toReceive) })}
        </span>
      )}
    </div>
  );
}
