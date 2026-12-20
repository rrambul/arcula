"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import { formatMonthInline } from "@/lib/month-label";
import type { ProjectionGoal } from "../lib/projection";

/**
 * The goals behind the chart's dashed line: name, deadline and what each still
 * needs out of its target, one per row.
 */
export function ProjectionGoalsList({ goals }: { goals: ProjectionGoal[] }) {
  const t = useTranslations("projection");
  const locale = useLocale();
  if (goals.length === 0) return null;
  return (
    <div className="mt-3 border-t border-border/70 pt-3">
      <p className="text-xs font-medium text-muted-foreground">{t("goalsBreakdown")}</p>
      <ul className="mt-1.5 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        {goals.map((g) => (
          <li key={g.id} className="flex items-baseline justify-between gap-3">
            <span className="min-w-0">
              <span className="block truncate">{g.name}</span>
              {g.deadline && (
                <span className="block text-xs text-muted-foreground">
                  {t("goalDeadline", { month: formatMonthInline(g.deadline, locale) })}
                </span>
              )}
            </span>
            <span className="shrink-0 text-right tabular-nums">
              <span className="block">{formatCurrency(g.remaining)}</span>
              <span className="block text-xs text-muted-foreground">
                {t("goalOfTarget", { target: formatCurrency(g.target) })}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
