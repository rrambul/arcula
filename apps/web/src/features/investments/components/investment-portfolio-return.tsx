"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import type { InvestmentSummary } from "../api/use-investments";
import { formatPercent, formatSignedPercent } from "../lib/format";
import { returnColor, returnGlyph, type PortfolioReturn } from "../lib/returns";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { signedMoney } from "@/lib/money-sign";

/**
 * What the active portfolio is worth against what went in, and its total
 * return; under them one line with the yearly rate (XIRR) and how it compares
 * with the CDI and inflation. A plain card: the figures carry it. The CDI share
 * names what the API measured it against (`cdiPercentBase`): the CDI paid over
 * the holding period, the latest published rate when that history was
 * unavailable, or the built-in rate, which is not the CDI the market paid.
 */
export function InvestmentPortfolioReturn({
  portfolio,
  summary,
}: {
  portfolio: PortfolioReturn;
  summary: InvestmentSummary | undefined;
}) {
  const t = useTranslations("investments");
  const locale = useLocale();

  const comparisons: string[] = [];
  if (summary?.cdiPercent != null) {
    const percent = formatPercent(summary.cdiPercent, locale, 0);
    if (summary.cdiPercentBase === "builtIn") {
      comparisons.push(t("cdiShareBuiltIn", { percent }));
    } else if (summary.cdiPercentBase === "current") {
      comparisons.push(t("cdiShareCurrent", { percent }));
    } else {
      comparisons.push(t("cdiShare", { percent }));
    }
  }
  if (summary?.realReturn != null) {
    const percent = formatPercent(Math.abs(summary.realReturn), locale);
    comparisons.push(
      summary.realReturn < 0 ? t("belowInflation", { percent }) : t("aboveInflation", { percent }),
    );
  }

  return (
    <Card className="animate-fade-up">
      <CardContent className="space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{t("currentValueLabel")}</p>
            <p className="font-display text-3xl font-bold leading-tight tracking-tight tabular-nums">
              {formatCurrency(portfolio.currentValue)}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {t("invested")}: {formatCurrency(portfolio.costBasis)}
            </p>
          </div>
          <div className={cn("sm:text-right", returnColor(portfolio.returnAmount))}>
            <p className="text-xs text-muted-foreground">{t("totalReturn")}</p>
            <p className="whitespace-nowrap text-xl font-bold leading-tight tabular-nums">
              <span aria-hidden="true">{returnGlyph(portfolio.returnAmount)}</span>{" "}
              {signedMoney(portfolio.returnAmount)}
            </p>
            <p className="text-sm font-medium tabular-nums">
              {formatSignedPercent(portfolio.returnPercent, locale)}
            </p>
          </div>
        </div>
        {summary?.xirr != null && (
          <p className="border-t pt-3 text-sm text-muted-foreground tabular-nums">
            {t("xirrPortfolio")}:{" "}
            <span className={cn("font-semibold", returnColor(summary.xirr))}>
              {t("xirrPerYear", { rate: formatSignedPercent(summary.xirr, locale) })}
            </span>
            {comparisons.map((part) => (
              <span key={part}> · {part}</span>
            ))}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
