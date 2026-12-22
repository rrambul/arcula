"use client";

import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import type { IncomeCommitmentMonth } from "@arcula/shared-types";
import { cn } from "@/lib/utils";
import { commitmentLevel, LEVEL_BAR, LEVEL_TEXT } from "../lib/commitment-level";

/** Diagonal stripes in the muted ink: "not measured", never a colour that means danger. */
const UNKNOWN_BAR =
  "bg-[repeating-linear-gradient(135deg,var(--color-muted-foreground)_0_2px,transparent_2px_6px)] opacity-40";

/**
 * One month of the horizon: what it has committed and its share of the
 * month's income. A month with no income entered shows a striped bar and
 * says so, instead of a full red bar.
 */
export function IncomeCommitmentMonthRow({
  m,
  label,
  pct,
}: {
  m: IncomeCommitmentMonth;
  label: string;
  /** The committed share, already formatted; ignored without income. */
  pct: string;
}) {
  const t = useTranslations("commitments");
  const level = commitmentLevel(m.committedPct);
  const width = m.committedPct === null ? 100 : Math.min(100, m.committedPct);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="tabular-nums">
          <span className={LEVEL_TEXT[level]}>{formatCurrency(m.committed)}</span>
          <span className="ml-1.5 text-xs text-muted-foreground">
            {level === "unknown" ? t("noIncomeMonth") : pct}
          </span>
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div
          className={cn(
            "h-full rounded-full",
            level === "unknown" ? UNKNOWN_BAR : LEVEL_BAR[level],
          )}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}
