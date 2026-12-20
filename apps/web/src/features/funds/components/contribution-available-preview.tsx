"use client";

import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import { IconArrowRight as ArrowRight } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

/**
 * The contribution dialog's "available now → after saving" line. A planned
 * contribution changes nothing until it is confirmed, and says so instead of
 * promising a figure that will not happen.
 */
export function ContributionAvailablePreview({
  current,
  next,
  hasAmount,
  isPlanned,
}: {
  current: number;
  /** Available once the contribution is saved (see previewAvailable). */
  next: number;
  /** Whether a valid amount was typed yet. */
  hasAmount: boolean;
  isPlanned: boolean;
}) {
  const t = useTranslations("funds");
  const changes = hasAmount && next !== current;

  return (
    <div role="status" aria-live="polite" className="space-y-1 rounded-lg bg-muted/40 px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <div>
          <p className="text-xs text-muted-foreground">{t("currentAvailable")}</p>
          <p className="text-sm font-semibold tabular-nums">{formatCurrency(current)}</p>
        </div>
        {changes && (
          <>
            <ArrowRight aria-hidden className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">{t("newAvailable")}</p>
              <p
                className={cn(
                  "text-sm font-semibold tabular-nums",
                  next > current && "text-emerald-700 dark:text-emerald-400",
                )}
              >
                {formatCurrency(next)}
              </p>
            </div>
          </>
        )}
      </div>
      {hasAmount && isPlanned && !changes && (
        <p className="text-xs text-muted-foreground">{t("plannedDoesNotChange")}</p>
      )}
    </div>
  );
}
