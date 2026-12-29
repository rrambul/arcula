"use client";

import { useTranslations } from "next-intl";
import { IconAlertTriangle as AlertTriangle } from "@tabler/icons-react";
import { formatCurrency } from "@arcula/shared-utils";
import type { IncomeCommitmentMonth } from "@arcula/shared-types";
import { LimitBar } from "@/components/ui/limit-bar";
import { cn } from "@/lib/utils";
import { commitmentLevel } from "../lib/commitment-level";

/** Diagonal stripes in the muted ink: "not measured", never a colour that means danger. */
const UNKNOWN_BAR =
  "bg-[repeating-linear-gradient(135deg,var(--color-muted-foreground)_0_2px,transparent_2px_6px)] opacity-40";

/**
 * One month of the horizon: what it has committed and its share of the
 * month's income, laid out like a row of the category lists. Committed money is
 * an expense to come, so its bar has the expenses' colour, and a tight month
 * says so on its share. A month with no income entered shows a striped bar and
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

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="truncate">{label}</span>
        <span className="shrink-0 whitespace-nowrap tabular-nums">
          <span className="font-medium">{formatCurrency(m.committed)}</span>
          <span
            className={cn(
              "ml-2 text-xs",
              level === "tight" ? "text-negative" : "text-muted-foreground",
            )}
          >
            {level === "tight" && (
              <AlertTriangle aria-hidden className="mr-1 inline h-3.5 w-3.5 align-[-2px]" />
            )}
            <span>{level === "unknown" ? t("noIncomeMonth") : pct}</span>
          </span>
        </span>
      </div>
      {level === "unknown" ? (
        <div aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
          <div className={cn("h-full", UNKNOWN_BAR)} />
        </div>
      ) : (
        <LimitBar value={m.committed} limit={m.expectedIncome} tone="expense" />
      )}
    </div>
  );
}
