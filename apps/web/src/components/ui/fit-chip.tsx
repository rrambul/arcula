"use client";

import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import { IconCircleCheck as CheckCircle, IconAlertTriangle as Warning } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

/** A planned purchase measured against what its month has free (the wishlist's `ItemFit`). */
export interface FitVerdict {
  fits: boolean;
  /** What the month keeps once this is bought. */
  remainingAfter: number;
  /** How far over the purchase goes; 0 when it fits. */
  shortfall: number;
}

/**
 * Whether a planned purchase fits what its month has free: green with what is
 * left, or red with how far over. Shown on a wishlist row and on a planned
 * purchase list. The explanation is screen-reader text inside the chip, not
 * only a hover title that keyboard and touch users never see.
 */
export function FitChip({ fit, className }: { fit: FitVerdict; className?: string }) {
  const t = useTranslations("wishlist");
  const label = fit.fits
    ? t("fitsBadge", { amount: formatCurrency(fit.remainingAfter) })
    : t("doesNotFitBadge", { amount: formatCurrency(fit.shortfall) });
  const hint = fit.fits ? t("fitsHint") : t("doesNotFitHint");
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
        fit.fits
          ? "bg-emerald-600/10 text-emerald-700 dark:text-emerald-400"
          : "bg-red-600/10 text-red-700 dark:text-red-400",
        className,
      )}
      title={hint}
    >
      {fit.fits ? (
        <CheckCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <Warning className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{label}</span>
      <span className="sr-only">. {hint}</span>
    </span>
  );
}
