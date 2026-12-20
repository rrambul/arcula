"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { formatCurrency, formatDate } from "@arcula/shared-utils";
import { getGoalProgress, type MonthlyPace } from "../lib/funds";
import { Progress } from "@/components/ui/progress";
import { InfoHint } from "@/components/ui/info-hint";
import { cn } from "@/lib/utils";

/**
 * Progress toward a goal's target, with the deadline countdown when one is
 * set. It measures what was saved (opening amount plus confirmed
 * contributions), not what is available, so spending never moves it back.
 */
export function FundGoalProgress({
  name,
  totalAmount,
  targetAmount,
  deadline,
  pace,
  onAdjustDeadline,
}: {
  name: string;
  totalAmount: number;
  targetAmount: number;
  deadline: Date | string | null;
  /** What to save each month to meet the deadline; null when there is nothing to pace. */
  pace?: MonthlyPace | null;
  /** Opens the goal's edit form, offered once the deadline has passed. */
  onAdjustDeadline: () => void;
}) {
  const t = useTranslations("funds");
  const locale = useLocale();
  const format = useFormatter();
  const { goalPct, reached, daysLeft } = getGoalProgress(totalAmount, targetAmount, deadline);
  const overdue = !reached && daysLeft != null && daysLeft < 0;
  const percent = format.number(goalPct / 100, { style: "percent" });
  const saved = formatCurrency(totalAmount);
  const target = formatCurrency(targetAmount);

  return (
    <section className="space-y-2 border-t pt-3">
      <div className="flex items-center gap-1.5 text-sm font-medium">
        {t("goalProgress")}
        <InfoHint text={t("progressHint")} label={t("goalProgress")} />
      </div>
      <p className="text-sm tabular-nums text-muted-foreground">
        {t("savedOfTarget", { saved, target })}
      </p>
      <Progress
        value={goalPct}
        className="h-2"
        aria-label={t("goalProgressOf", { name })}
        aria-valuetext={t("progressValueText", { percent, saved, target })}
        indicatorClassName={reached ? "bg-emerald-600" : undefined}
      />
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="tabular-nums">{percent}</span>
        {deadline && (
          <span
            className={cn("tabular-nums", overdue && "font-medium text-red-700 dark:text-red-400")}
          >
            {/* A reached goal says so in its title badge; here only the date stays. */}
            {!reached &&
              `${overdue ? t("goalOverdue") : t("daysLeft", { days: daysLeft ?? 0 })} · `}
            {formatDate(new Date(deadline), locale)}
          </span>
        )}
      </div>
      {pace && (
        <p className="text-sm font-medium tabular-nums">
          {t("monthlyPace", {
            amount: formatCurrency(pace.amount),
            month: format.dateTime(new Date(pace.deadline), {
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            }),
          })}
        </p>
      )}
      {overdue && (
        <button
          type="button"
          className="-mx-1 min-h-9 rounded-md px-1 text-sm font-medium text-red-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-red-400"
          onClick={onAdjustDeadline}
        >
          {t("adjustDeadline")}
        </button>
      )}
    </section>
  );
}
