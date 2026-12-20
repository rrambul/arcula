"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatCurrency, toUtcMonth } from "@arcula/shared-utils";
import type { Transaction } from "@arcula/shared-types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useTransactions } from "../api/use-transactions";
import { formatMonthLabel } from "@/lib/month-label";
import { useFormatDay } from "@/lib/use-format-day";

/** Mirrors the `take` in PrismaTransactionRepository.findAll — see `capped` below. */
const RESULT_LIMIT = 500;

interface CategoryHistoryDialogProps {
  categoryId: string;
  categoryName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface MonthGroup {
  key: string;
  total: number;
  transactions: Transaction[];
}

/**
 * Every transaction in one category across all months, grouped by month with
 * subtotals. The ledger itself stays month-scoped; this is the drill-down for
 * "how much have I ever spent on this?".
 */
export function CategoryHistoryDialog({
  categoryId,
  categoryName,
  open,
  onOpenChange,
}: CategoryHistoryDialogProps) {
  const t = useTranslations("transactions.categoryHistory");
  const locale = useLocale();
  const formatDay = useFormatDay();
  // No `month` filter — this is the whole history for the category.
  const { data: transactions, isLoading } = useTransactions({ categoryId });

  const { groups, total, count } = useMemo(() => {
    const rows = transactions ?? [];
    const byMonth = new Map<string, MonthGroup>();

    // The API returns newest-first, so insertion order already sorts the months.
    for (const tx of rows) {
      const key = toUtcMonth(tx.date);
      const group = byMonth.get(key) ?? { key, total: 0, transactions: [] };
      group.total += tx.amount;
      group.transactions.push(tx);
      byMonth.set(key, group);
    }

    return {
      groups: [...byMonth.values()],
      total: rows.reduce((sum, tx) => sum + tx.amount, 0),
      count: rows.length,
    };
  }, [transactions]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("title", { category: categoryName })}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        {isLoading && (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}

        {!isLoading && count === 0 && (
          <p className="rounded-md border border-dashed border-border px-3 py-8 text-center text-sm text-muted-foreground">
            {t("empty")}
          </p>
        )}

        {!isLoading && count > 0 && (
          <div className="space-y-4">
            <div className="flex items-baseline justify-between rounded-md border border-border bg-muted/40 px-3 py-2">
              <span className="text-sm text-muted-foreground">{t("total")}</span>
              <span className="text-right">
                <span className="block font-display text-lg font-semibold tabular-nums text-foreground">
                  {formatCurrency(total)}
                </span>
                <span className="block text-xs text-muted-foreground">{t("count", { count })}</span>
              </span>
            </div>

            {count === RESULT_LIMIT && (
              <p className="text-xs text-muted-foreground">
                {t("capped", { limit: RESULT_LIMIT })}
              </p>
            )}

            {groups.map((group) => (
              <div key={group.key} className="space-y-1">
                <div className="flex items-baseline justify-between border-b border-border pb-1">
                  <h3 className="text-sm font-medium text-foreground">
                    {formatMonthLabel(group.key, locale)}
                  </h3>
                  <span className="text-sm font-medium tabular-nums text-foreground">
                    {formatCurrency(group.total)}
                  </span>
                </div>
                <ul>
                  {group.transactions.map((tx) => (
                    <li
                      key={tx.id}
                      className="flex items-baseline justify-between gap-3 py-1.5 text-sm"
                    >
                      <span className="w-20 shrink-0 text-xs tabular-nums text-muted-foreground">
                        {formatDay(tx.date)}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-foreground">{tx.title}</span>
                      <span className="shrink-0 tabular-nums text-foreground">
                        {formatCurrency(tx.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
