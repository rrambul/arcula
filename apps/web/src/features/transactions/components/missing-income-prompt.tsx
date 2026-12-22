"use client";

import { useLocale, useTranslations } from "next-intl";
import { IconCalendarPlus as CalendarPlus } from "@tabler/icons-react";
import { TransactionType } from "@arcula/shared-types";
import { Button } from "@/components/ui/button";
import { formatMonthRanges } from "@/lib/month-label";
import { useUiStore } from "@/lib/stores/ui-store";
import { cn } from "@/lib/utils";

/**
 * Says which months have no income entered and offers to add it as a monthly
 * recurring income, starting in the first of them. A month without income is
 * a gap in the plan, not a month of zero income, so the figures that need it
 * say so here instead of showing a share or a total as fact. `detail` says
 * what the page does with those months meanwhile.
 */
export function MissingIncomePrompt({
  months,
  detail,
  className,
}: {
  months: readonly string[];
  detail?: string;
  className?: string;
}) {
  const t = useTranslations("missingIncome");
  const locale = useLocale();
  const openNewTransaction = useUiStore((s) => s.openNewTransaction);

  const first = [...months].sort()[0];
  if (!first) return null;

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-dashed border-border p-3 text-sm sm:flex-row sm:items-center",
        className,
      )}
    >
      <CalendarPlus
        aria-hidden
        className="hidden h-5 w-5 shrink-0 text-muted-foreground sm:block"
      />
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="font-medium">{t("title", { months: formatMonthRanges(months, locale) })}</p>
        <p className="text-xs text-muted-foreground">
          {t("body")}
          {detail && ` ${detail}`}
        </p>
      </div>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="shrink-0 self-start sm:self-center"
        onClick={() =>
          openNewTransaction(TransactionType.RECEIVABLE, { recurring: true, date: `${first}-01` })
        }
      >
        {t("action")}
      </Button>
    </div>
  );
}
