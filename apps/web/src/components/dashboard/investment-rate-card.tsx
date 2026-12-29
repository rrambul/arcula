"use client";

import { useFormatter, useTranslations } from "next-intl";
import { IconPercentage as Percent } from "@tabler/icons-react";
import { formatCurrency } from "@arcula/shared-utils";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { CARD_HOVER, TILE_TONES } from "./dashboard-styles";

interface InvestmentRateCardProps {
  /** Share of income invested, as a fraction (0.23 = 23%). */
  rate: number;
  invested: number;
  income: number;
}

export function InvestmentRateCard({ rate, invested, income }: InvestmentRateCardProps) {
  const t = useTranslations("dashboard");
  const format = useFormatter();

  return (
    <Card className={CARD_HOVER}>
      <CardContent className="flex flex-wrap items-center gap-x-3 gap-y-1 p-4">
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
            TILE_TONES.investment,
          )}
        >
          <Percent aria-hidden className="h-5 w-5" />
        </span>
        <span className="text-xl font-bold tabular-nums">
          {format.number(rate, { style: "percent", maximumFractionDigits: 0 })}
        </span>
        <span className="text-sm text-muted-foreground">{t("investmentRateTitle")}</span>
        <span className="text-xs text-muted-foreground sm:ml-auto">
          {t("investmentRateSub", {
            invested: formatCurrency(invested),
            income: formatCurrency(income),
          })}
        </span>
      </CardContent>
    </Card>
  );
}
