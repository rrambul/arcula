"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Investment } from "@arcula/shared-types";
import { formatCurrency, formatDate, investedAmount, toUtcMonth } from "@arcula/shared-utils";
import { formatMonthInline } from "@/lib/month-label";

/**
 * The card's headline figure and the line under it. A marked position leads
 * with what it is worth today and says what went in; an unmarked one leads
 * with what went in (its "Initial" only when aportes or resgates moved it); a
 * planned one with the amount it will take and the day it is planned for.
 */
export function InvestmentCardFigures({ investment }: { investment: Investment }) {
  const t = useTranslations("investments");
  const locale = useLocale();
  const invested = investedAmount(investment);
  const marked = !investment.isPlanned && investment.currentValue != null;
  const date = new Date(investment.date);

  let label = t("invested");
  if (investment.isPlanned) label = t("plannedAmount");
  else if (marked) label = t("currentValueLabel");

  const details: string[] = [];
  if (marked) details.push(`${t("invested")} ${formatCurrency(invested)}`);
  else if (!investment.isPlanned && investment.amount !== invested) {
    details.push(`${t("initial")} ${formatCurrency(investment.amount)}`);
  }
  details.push(
    investment.isPlanned
      ? t("plannedFor", { date: formatDate(date, locale) })
      : t("since", { month: formatMonthInline(toUtcMonth(investment.date), locale) }),
  );

  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold leading-tight tabular-nums">
        {formatCurrency(marked ? (investment.currentValue ?? invested) : invested)}
      </p>
      <p className="mt-1 text-xs text-muted-foreground tabular-nums">{details.join(" · ")}</p>
    </div>
  );
}
