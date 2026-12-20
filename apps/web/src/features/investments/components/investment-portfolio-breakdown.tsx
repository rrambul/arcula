"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatCurrency, type PortfolioSlice } from "@arcula/shared-utils";
import { formatPercent } from "../lib/format";
import { InvestmentTypeIcon, TYPE_COLORS, getTypeLabel } from "./investment-type";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

/**
 * Share of the active portfolio held in each investment type: one line per
 * type (name, amount, share) over a short bar, two columns on wide screens.
 * The count shows only when a type holds more than one position.
 */
export function InvestmentPortfolioBreakdown({ slices }: { slices: PortfolioSlice[] }) {
  const t = useTranslations("investments");
  const locale = useLocale();

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{t("portfolioBreakdown")}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-x-10 gap-y-4 lg:grid-cols-2">
          {slices.map((item) => {
            const label = getTypeLabel(item.type, t);
            return (
              <li key={item.type} className="flex items-center gap-3">
                <InvestmentTypeIcon type={item.type} size="sm" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-medium" title={label}>
                      {label}
                      {item.count > 1 && (
                        <span className="font-normal text-muted-foreground">
                          {" "}
                          · {t("investmentCount", { count: item.count })}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatCurrency(item.total)}
                      <span className="ml-2 inline-block w-10 text-right text-xs text-muted-foreground">
                        {formatPercent(item.percentage / 100, locale, 0)}
                      </span>
                    </span>
                  </div>
                  <Progress
                    value={item.percentage}
                    className="h-1.5"
                    aria-label={label}
                    indicatorClassName={TYPE_COLORS[item.type].bar}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
