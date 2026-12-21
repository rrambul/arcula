"use client";

import { useTranslations } from "next-intl";
import {
  IconTrendingUp as TrendingUp,
  IconTrendingDown as TrendingDown,
} from "@tabler/icons-react";
import type { MonthlySummary } from "@arcula/shared-types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { CARD_HOVER } from "./dashboard-styles";
import { PlannedVsRealizedRow, type PlannedVsRealizedRowProps } from "./planned-vs-realized-row";

/** How much of the month's scheduled expenses and income has actually happened. */
export function PlannedVsRealizedCard({ data }: { data: MonthlySummary["plannedVsRealized"] }) {
  const t = useTranslations("dashboard");
  const tc = useTranslations("common");

  const rows: PlannedVsRealizedRowProps[] = [
    {
      label: tc("expenses"),
      icon: TrendingDown,
      planned: data.plannedExpenses,
      realized: data.realizedExpenses,
      overdue: data.overdueExpenses,
      // Paying a scheduled bill is the plan working, not a warning: a neutral
      // fill, so red stays reserved for what is actually off plan.
      progressColor: "bg-slate-500 dark:bg-slate-400",
      // Spending is ordinary, not a warning: a neutral icon, like the fill.
      iconBg: "bg-muted",
      iconColor: "text-muted-foreground",
    },
    {
      label: tc("income"),
      icon: TrendingUp,
      planned: data.plannedIncome,
      realized: data.realizedIncome,
      overdue: data.overdueIncome,
      progressColor: "bg-green-600",
      iconBg: "bg-positive-muted",
      iconColor: "text-positive",
    },
  ];

  return (
    <Card className={CARD_HOVER}>
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-1.5 text-base">
          {t("plannedVsRealized")}
          <InfoHint label={t("plannedVsRealized")} text={t("hintPlannedVsRealized")} />
        </CardTitle>
        <CardDescription className="text-balance">{t("trackBudgetedAmounts")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {rows.map((row) => (
          <PlannedVsRealizedRow key={row.label} {...row} />
        ))}
      </CardContent>
    </Card>
  );
}
