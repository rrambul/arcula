"use client";

import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import { Button } from "@/components/ui/button";
import { includedTotals, missingCategoryIds, type EditableRow } from "../lib/import-wizard";

/**
 * The bar that stays at the foot of the review: what the import will write
 * (rows, expenses, income), what still blocks it (rows with no category, with
 * a jump to the first one), and the import button, in reach on a long table.
 */
export function ImportReviewFooter({
  rows,
  isPending,
  onImport,
  onGoToMissing,
}: {
  rows: EditableRow[];
  isPending: boolean;
  onImport: () => void;
  onGoToMissing: (id: string) => void;
}) {
  const t = useTranslations("import");
  const totals = includedTotals(rows);
  const missing = missingCategoryIds(rows);
  const firstMissing = missing[0];
  // A "R$ 0,00 in income" line is noise; only the sides the import touches show.
  const sums = [
    totals.expenses > 0 && t("totalsExpenses", { amount: formatCurrency(totals.expenses) }),
    totals.income > 0 && t("totalsIncome", { amount: formatCurrency(totals.income) }),
  ].filter(Boolean);

  return (
    // The negative bottom cancels the scroll area's padding (80px on phones,
    // above the bottom nav; 24px from md), so the bar sits flush on what is
    // below it instead of floating with rows showing under it.
    <div className="sticky -bottom-4 z-10 -mx-4 border-t border-border/60 bg-background/95 px-4 py-3 backdrop-blur-md md:-bottom-6 md:-mx-6 md:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-0.5 text-sm">
          <p className="tabular-nums">
            <span className="font-medium">{t("reviewTitle", { count: totals.count })}</span>
            {sums.map((sum) => (
              <span key={String(sum)} className="text-muted-foreground">
                {" · "}
                {sum}
              </span>
            ))}
          </p>
          {firstMissing && (
            <p className="flex flex-wrap items-center gap-x-2 font-medium text-red-700 dark:text-red-400">
              {t("missingCount", { count: missing.length })}
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto min-h-8 px-0 text-red-700 dark:text-red-400"
                onClick={() => onGoToMissing(firstMissing)}
              >
                {t("goToFirstMissing")}
              </Button>
            </p>
          )}
        </div>
        <Button
          onClick={onImport}
          disabled={isPending || totals.count === 0}
          className="w-full shrink-0 sm:w-auto"
        >
          {isPending ? t("importing") : t("importButton", { count: totals.count })}
        </Button>
      </div>
    </div>
  );
}
