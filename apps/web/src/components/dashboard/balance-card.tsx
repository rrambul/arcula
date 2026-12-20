"use client";

import { useTranslations } from "next-intl";
import {
  IconTrendingUp as TrendingUp,
  IconTrendingDown as TrendingDown,
  IconArrowUpRight as ArrowUpRight,
  IconArrowDownRight as ArrowDownRight,
} from "@tabler/icons-react";
import type { MonthlySummary } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import { Card, CardContent } from "@/components/ui/card";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { InfoHint } from "@/components/ui/info-hint";
import { cn } from "@/lib/utils";
import { CARD_HOVER } from "./dashboard-styles";
import { computeBalanceDelta } from "./dashboard-metrics";

interface BalanceCardProps {
  balance: number;
  /** Income received minus expenses paid so far this month. */
  realizedBalance: number;
  /** Last month's summary; undefined until it loads. */
  prevSummary: MonthlySummary | undefined;
  totalIncome: number;
  totalExpenses: number;
}

/**
 * The month's projected balance (income − expenses, scheduled ones included),
 * what of it has already happened, its move against last month, and the totals
 * behind it. Deliberately quieter than the allowance beside it: it is context
 * for that number, not a rival answer to "how much can I spend".
 */
export function BalanceCard({
  balance,
  realizedBalance,
  prevSummary,
  totalIncome,
  totalExpenses,
}: BalanceCardProps) {
  const t = useTranslations("dashboard");
  const { delta, up, show: showDelta } = computeBalanceDelta(balance, prevSummary);

  return (
    <Card className={cn("animate-fade-up", CARD_HOVER)}>
      <CardContent className="p-5">
        <div className="flex items-center gap-1.5">
          <h3 className="text-sm font-medium text-muted-foreground">{t("balance")}</h3>
          <InfoHint label={t("balance")} text={t("hintBalance")} />
        </div>

        <p
          className={cn(
            "mt-1.5 text-2xl font-semibold tracking-tight tabular-nums",
            balance < 0 && "text-red-600 dark:text-red-400",
          )}
        >
          <AnimatedNumber value={balance} format={formatCurrency} />
        </p>

        <p className="mt-1 text-xs tabular-nums text-muted-foreground">
          {t("realizedSoFar", { amount: formatCurrency(realizedBalance) })}
        </p>

        {showDelta && (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium tabular-nums",
                up
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400"
                  : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
              )}
            >
              {up ? (
                <ArrowUpRight aria-hidden className="h-3 w-3" />
              ) : (
                <ArrowDownRight aria-hidden className="h-3 w-3" />
              )}
              {up ? "+" : "−"}
              {formatCurrency(Math.abs(delta))}
            </span>
            <span className="text-muted-foreground">{t("vsLastMonth")}</span>
          </p>
        )}

        <dl className="mt-4 space-y-2.5 border-t border-border pt-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-1.5 text-muted-foreground">
              <TrendingUp aria-hidden className="h-3.5 w-3.5 text-green-700 dark:text-green-400" />
              {t("totalIncome")}
            </dt>
            <dd className="font-semibold tabular-nums">
              <AnimatedNumber value={totalIncome} format={formatCurrency} />
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-1.5 text-muted-foreground">
              <TrendingDown aria-hidden className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
              {t("totalExpenses")}
            </dt>
            <dd className="font-semibold tabular-nums">
              <AnimatedNumber value={totalExpenses} format={formatCurrency} />
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}
