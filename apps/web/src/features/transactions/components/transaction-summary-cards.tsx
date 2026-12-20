"use client";

import { useTranslations } from "next-intl";
import type { MonthlySummary } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import { EXPENSE_TONE } from "../lib/transactions";
import { FigureTile } from "@/components/ui/figure-tile";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const GRID = "grid grid-cols-3 gap-2 sm:gap-4";
/** The footnotes only fit beside the figures from sm; a phone keeps the strip one line tall. */
const FOOTNOTE = "mt-1 hidden text-xs tabular-nums text-muted-foreground sm:block";

/**
 * Income, expenses and the projected balance for the selected month, as on the
 * dashboard: the balance counts what is still scheduled, so it carries the
 * dashboard's name and a footnote with what has already happened. A summary
 * that has not loaded shows placeholders, never zeros.
 */
export function TransactionSummaryCards({ summary }: { summary: MonthlySummary | undefined }) {
  const t = useTranslations("transactions");
  const tc = useTranslations("common");
  const td = useTranslations("dashboard");

  if (!summary) {
    return (
      <div className={GRID} aria-hidden>
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="space-y-2 px-3 py-2.5 sm:p-4">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-5 w-20 sm:h-8 sm:w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const pvr = summary.plannedVsRealized;
  const realizedBalance = pvr.realizedIncome - pvr.realizedExpenses;

  return (
    <div className={GRID}>
      <FigureTile variant="strip" label={tc("income")} value={summary.totalIncome}>
        <p className={FOOTNOTE}>
          {t("receivedSoFar", { amount: formatCurrency(pvr.realizedIncome) })}
        </p>
      </FigureTile>
      <FigureTile variant="strip" label={tc("expenses")} value={summary.totalExpenses}>
        <p className={FOOTNOTE}>
          {t("paidSoFar", { amount: formatCurrency(pvr.realizedExpenses) })}
        </p>
      </FigureTile>
      <FigureTile
        variant="strip"
        label={td("balance")}
        value={summary.balance}
        tone={summary.balance < 0 ? EXPENSE_TONE : undefined}
      >
        <p className={FOOTNOTE}>
          {td("realizedSoFar", { amount: formatCurrency(realizedBalance) })}
        </p>
      </FigureTile>
    </div>
  );
}
