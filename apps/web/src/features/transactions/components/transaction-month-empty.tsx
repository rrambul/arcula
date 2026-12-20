"use client";

import { useLocale, useTranslations } from "next-intl";
import { TransactionType } from "@arcula/shared-types";
import { IconArrowsExchange as ArrowRightLeft, IconCopy as Copy } from "@tabler/icons-react";
import { useTransactions } from "../api/use-transactions";
import { useTrendSummary } from "../api/use-summary";
import { getPreviousMonth } from "../lib/transactions";
import { formatMonthInline } from "@/lib/month-label";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

/**
 * What an empty tab says. A month with nothing yet, when the month before has
 * rows, offers to copy them in (the same copy as "Copy to next month", run
 * from the other end); a user with no history at all gets the first-run copy.
 */
export function TransactionMonthEmpty({
  month,
  type,
  monthHasRows,
  onAdd,
  onCopyFrom,
}: {
  month: string;
  /** The tab that is empty. */
  type: TransactionType;
  /** Whether the month has rows of the other type. */
  monthHasRows: boolean;
  onAdd: () => void;
  onCopyFrom: (fromMonth: string) => void;
}) {
  const t = useTranslations("transactions");
  const locale = useLocale();
  const previous = getPreviousMonth(month);
  const { data: previousRows } = useTransactions({ month: previous });
  const { data: trend } = useTrendSummary(6);

  const firstRun =
    !monthHasRows &&
    !previousRows?.length &&
    !!trend?.every((m) => m.totalIncome === 0 && m.totalExpenses === 0);
  const canCopy = !!previousRows?.length;
  const monthName = formatMonthInline(month, locale);

  const title = firstRun
    ? t("noTransactions")
    : monthHasRows
      ? t(type === TransactionType.EXPENSE ? "noExpensesIn" : "noIncomeIn", { month: monthName })
      : t("emptyMonth", { month: monthName });

  return (
    <EmptyState
      icon={ArrowRightLeft}
      title={title}
      description={
        canCopy
          ? t("emptyMonthCopyHint", { previous: formatMonthInline(previous, locale, false) })
          : t("noTransactionsDescription")
      }
      actionLabel={t("addTransaction")}
      onAction={onAdd}
    >
      {canCopy && (
        <Button variant="outline" size="sm" onClick={() => onCopyFrom(previous)}>
          <Copy aria-hidden className="mr-2 h-4 w-4" />
          {t("copyFrom", { month: formatMonthInline(previous, locale, false) })}
        </Button>
      )}
    </EmptyState>
  );
}
