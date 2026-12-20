"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { InstallmentPurchaseWithDetails } from "../api/use-installments";
import type { CreditCardLookup } from "../lib/installments";
import { groupByCard, monthFigures, monthInstallments } from "../lib/installment-month";
import { NoMatches, type InstallmentFilters } from "./installment-empty-states";
import { InstallmentMonthGroup } from "./installment-month-group";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FigureTile } from "@/components/ui/figure-tile";
import { Progress } from "@/components/ui/progress";
import { IconCalendar as Calendar } from "@tabler/icons-react";
import { formatMonthInline } from "@/lib/month-label";

/**
 * Every installment that falls in one month, across all purchases, grouped by
 * card so each group can be checked against that card's bill.
 */
export function InstallmentMonthView({
  purchases,
  month,
  creditCardMap,
  filters,
}: {
  purchases: InstallmentPurchaseWithDetails[];
  /** YYYY-MM */
  month: string;
  creditCardMap: CreditCardLookup;
  filters: InstallmentFilters;
}) {
  const t = useTranslations("installments");
  const locale = useLocale();

  const { installments, figures, groups } = useMemo(() => {
    const installments = monthInstallments(purchases, month);
    return {
      installments,
      figures: monthFigures(installments),
      groups: groupByCard(installments, creditCardMap),
    };
  }, [purchases, month, creditCardMap]);

  if (installments.length === 0) {
    if (filters.active) return <NoMatches filters={filters} />;
    return <EmptyState icon={Calendar} title={t("noMonthly")} />;
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <FigureTile
          label={t("monthTotalFor", { month: formatMonthInline(month, locale) })}
          value={figures.total}
        />
        <FigureTile label={t("pending")} value={figures.pendingAmount} />
        <Card className="col-span-2 lg:col-span-1">
          <CardContent className="px-4 py-3">
            <p className="text-xs text-muted-foreground">{t("monthPaidCount")}</p>
            <div className="mt-1 flex items-center gap-3">
              <Progress
                value={figures.paidCount}
                max={installments.length}
                indicatorClassName="bg-green-600"
                className="flex-1"
                aria-label={t("monthPaidCount")}
              />
              <span className="text-lg font-semibold tabular-nums sm:text-xl">
                {figures.paidCount}/{installments.length}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle as="h2" className="text-base">
            {t("title")} ({installments.length})
          </CardTitle>
          <CardDescription>{t("monthViewNote")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {groups.map((group) => (
            <InstallmentMonthGroup
              key={group.creditCardId ?? "none"}
              group={group}
              showHeading={groups.length > 1}
            />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
