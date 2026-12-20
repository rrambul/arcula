"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import type { PurchaseWishlistItem } from "@arcula/shared-types";
import { IconCalendar as Calendar } from "@tabler/icons-react";
import { Card, CardContent } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { computeMonthlySpend, sumTierTotals } from "../lib/monthly";
import { formatMonthLabel } from "@/lib/month-label";
import { TIER_COLORS, TIER_LABEL_KEY, TIER_ORDER } from "@/lib/wishlist-tiers";
import { WishlistMonthlySummaryRow } from "./wishlist-monthly-summary-row";

interface Props {
  /** The active term's items: the summary shows the same term as the list under it. */
  items: PurchaseWishlistItem[];
  /**
   * What each month has free to spend, keyed by `YYYY-MM`. Months without an
   * entry simply show no figure — see `hasUsableAllowance` in ../lib/fit.
   */
  availableByMonth?: Map<string, number>;
}

/**
 * "How much will I spend each month" — planned (not yet purchased) wishlist spend
 * bucketed by the month of each item's planned date, with a per-tier breakdown.
 *
 * It follows the term tab above it: a distant long-term purchase would otherwise
 * dwarf the near-term months and mix two very different planning horizons into
 * one timeline, so each term gets its own bars on its own scale.
 */
export function WishlistMonthlySummary({ items, availableByMonth }: Props) {
  const t = useTranslations("wishlist");
  const locale = useLocale();

  const months = useMemo(() => computeMonthlySpend(items), [items]);
  const { tierTotals, total, maxTotal } = useMemo(() => {
    const totals = sumTierTotals(months);
    return {
      tierTotals: totals,
      total: TIER_ORDER.reduce((sum, tier) => sum + totals[tier], 0),
      maxTotal: months.reduce((max, m) => Math.max(max, m.total), 0),
    };
  }, [months]);

  if (months.length === 0) return null;

  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <h2 className="text-base font-semibold leading-tight">{t("monthlySpend")}</h2>
              <InfoHint label={t("monthlySpend")} text={t("monthlySpendHint")} />
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t("monthlySpendSubtitle", { amount: formatCurrency(total), count: months.length })}
            </p>
          </div>
          <ul className="flex flex-wrap items-center gap-1.5" aria-label={t("formCategory")}>
            {TIER_ORDER.filter((tier) => tierTotals[tier] > 0).map((tier) => (
              <li
                key={tier}
                className="flex items-center gap-1.5 rounded-full border bg-muted/40 px-2.5 py-1 text-xs"
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: TIER_COLORS[tier] }}
                  aria-hidden="true"
                />
                <span className="text-muted-foreground">{t(TIER_LABEL_KEY[tier])}</span>
                <span className="font-medium tabular-nums">{formatCurrency(tierTotals[tier])}</span>
              </li>
            ))}
          </ul>
        </div>

        <ul>
          {months.map((m) => (
            <WishlistMonthlySummaryRow
              key={m.month}
              month={m}
              label={formatMonthLabel(m.month, locale, "short")}
              scale={maxTotal}
              available={availableByMonth?.get(m.month)}
            />
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
