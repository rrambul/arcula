"use client";

import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import { cn } from "@/lib/utils";
import { monthBar, type MonthlyWishlistSpend } from "../lib/monthly";
import { TIER_COLORS, TIER_LABEL_KEY, TIER_ORDER } from "@/lib/wishlist-tiers";

interface Props {
  month: MonthlyWishlistSpend;
  label: string;
  /** The largest month total in the section: every bar in it shares this scale. */
  scale: number;
  /** What the month has free to spend; undefined when there is no figure for it. */
  available?: number;
}

/** Diagonal stripes laid over the part of a bar that doesn't fit the month. */
const OVER_STRIPES =
  "repeating-linear-gradient(135deg, rgb(255 255 255 / 0.55) 0 3px, transparent 3px 7px)";

/**
 * One month: a stacked tier bar on a full-width track, a tick where the month's
 * free money runs out, and the total with what stays free (or how far over).
 */
export function WishlistMonthlySummaryRow({ month, label, scale, available }: Props) {
  const t = useTranslations("wishlist");
  const { widthPct, limitPct, leftover } = monthBar(month, scale, available);
  const over = leftover !== null && leftover < 0;
  const tiers = TIER_ORDER.filter((tier) => month.byTier[tier] > 0);

  return (
    <li className="-mx-2 grid grid-cols-[5.75rem_minmax(0,1fr)_7.5rem] items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/50 sm:grid-cols-[6.5rem_minmax(0,1fr)_9.5rem] sm:gap-4">
      <span className="whitespace-nowrap text-sm font-medium tabular-nums">{label}</span>

      <div className="relative h-3 rounded-full bg-muted">
        {/* The bar's split, for screen readers: the segments only say it in color and on hover. */}
        <span className="sr-only">
          {tiers
            .map((tier) => `${t(TIER_LABEL_KEY[tier])}: ${formatCurrency(month.byTier[tier])}`)
            .join(", ")}
          {available !== undefined &&
            `. ${t("monthAvailable", { amount: formatCurrency(available) })}`}
        </span>
        <div
          className="absolute inset-y-0 left-0 flex gap-[2px] overflow-hidden rounded-full transition-[width] duration-500 ease-out"
          style={{ width: `${widthPct}%`, minWidth: tiers.length > 0 ? 6 : 0 }}
        >
          {tiers.map((tier) => (
            <span
              key={tier}
              className="h-full"
              style={{
                backgroundColor: TIER_COLORS[tier],
                flexGrow: month.byTier[tier],
                flexBasis: 0,
                minWidth: 3,
              }}
              title={`${t(TIER_LABEL_KEY[tier])}: ${formatCurrency(month.byTier[tier])}`}
            />
          ))}
        </div>
        {over && limitPct !== null && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 rounded-r-full"
            style={{
              left: `${limitPct}%`,
              width: `${widthPct - limitPct}%`,
              backgroundImage: OVER_STRIPES,
            }}
          />
        )}
        {limitPct !== null && available !== undefined && (
          <span
            className={cn(
              "absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full",
              over ? "bg-red-600 dark:bg-red-400" : "bg-foreground/40",
            )}
            style={{ left: `${limitPct}%` }}
            title={t("monthAvailable", { amount: formatCurrency(available) })}
          />
        )}
      </div>

      <span className="flex flex-col items-end gap-0.5 text-right">
        <span className="text-sm font-semibold tabular-nums">{formatCurrency(month.total)}</span>
        {/* Only where the column has a fixed width: on a phone it sizes to its
            text, and a wider row would shorten its bar against the others. The
            month headers below carry the full price on every screen. A month
            that only pays earlier items' installments has no price of its own. */}
        {month.fullPrice > 0 && Math.abs(month.fullPrice - month.total) >= 0.005 && (
          <span className="hidden text-xs tabular-nums text-muted-foreground sm:block">
            {t("monthFullPrice", { amount: formatCurrency(month.fullPrice) })}
          </span>
        )}
        {leftover !== null && (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
              over
                ? "bg-red-500/10 text-red-700 dark:text-red-400"
                : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
            )}
          >
            {over
              ? t("monthOverBy", { amount: formatCurrency(-leftover) })
              : t("monthLeftAfter", { amount: formatCurrency(leftover) })}
          </span>
        )}
      </span>
    </li>
  );
}
