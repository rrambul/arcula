"use client";

import { useFormatter, useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import { shareOf, type CategoryBreakdownRow } from "./category-breakdown";

interface Props {
  rows: CategoryBreakdownRow[];
  /** What the list adds up, which sets the colour of every bar in it. */
  tone: "expense" | "income";
  /** What each row's percentage is a share of: the month's income for expenses, the total for income. */
  shareBase: number;
  /** i18n key (dashboard namespace) for the percentage's meaning, e.g. "ofIncome". */
  shareLabelKey: "shareOfIncome" | "shareOfTotal";
  /** i18n key for the realized part: "paid" for expenses, "received" for income. */
  realizedKey: "legendPaid" | "legendReceived";
  emptyKey: "noExpenseData" | "noIncomeData";
}

/** Hatched fill for the scheduled part of a bar. */
function hatch(color: string): string {
  return `repeating-linear-gradient(135deg, ${color} 0 3px, transparent 3px 6px)`;
}

/**
 * Where the month's money went (or came from), as a ranked list: every row
 * carries its amount and share in text, and its bar splits what already
 * happened (solid) from what is still scheduled (hatched). The bars share one
 * colour, the one expenses or income have in every other chart; the category's own
 * colour is the dot beside its name. Replaces a donut with a fourteen-entry legend
 * and a percentage bar chart that drew the same data.
 */
export function CategoryBreakdownList({
  rows,
  tone,
  shareBase,
  shareLabelKey,
  realizedKey,
  emptyKey,
}: Props) {
  const t = useTranslations("dashboard");
  const format = useFormatter();

  if (rows.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">{t(emptyKey)}</p>;
  }

  const max = rows[0]?.total ?? 0;
  const barColor = `var(--series-${tone})`;
  const hasSplit = rows.some((r) => (r.planned ?? 0) > 0);

  return (
    <div className="space-y-4">
      {hasSplit && (
        <div aria-hidden className="flex gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm" style={{ backgroundColor: barColor }} />
            {t(realizedKey)}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm" style={{ backgroundImage: hatch(barColor) }} />
            {t("legendScheduled")}
          </span>
        </div>
      )}
      <ul className="space-y-3">
        {rows.map((row) => {
          const share = shareOf(row.total, shareBase);
          const width = (n: number) => (max > 0 ? `${(n / max) * 100}%` : "0%");
          return (
            <li key={row.categoryId} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: row.color }}
                  />
                  <span className="truncate">{row.name}</span>
                </span>
                <span className="shrink-0 whitespace-nowrap tabular-nums">
                  <span className="font-medium">{formatCurrency(row.total)}</span>
                  {share !== null && (
                    <span className="ml-2 text-xs text-muted-foreground">
                      {t(shareLabelKey, {
                        pct: format.number(share, { style: "percent", maximumFractionDigits: 0 }),
                      })}
                    </span>
                  )}
                </span>
              </div>
              <div aria-hidden className="flex h-2 overflow-hidden rounded-full bg-muted">
                {row.realized === null ? (
                  <div style={{ width: width(row.total), backgroundColor: barColor }} />
                ) : (
                  <>
                    <div style={{ width: width(row.realized), backgroundColor: barColor }} />
                    <div
                      style={{ width: width(row.planned ?? 0), backgroundImage: hatch(barColor) }}
                    />
                  </>
                )}
              </div>
              {row.realized !== null && (row.planned ?? 0) > 0 && (
                <p className="text-xs tabular-nums text-muted-foreground">
                  {t("rowSplit", {
                    realizedLabel: t(realizedKey),
                    realized: formatCurrency(row.realized),
                    planned: formatCurrency(row.planned ?? 0),
                  })}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
