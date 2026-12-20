"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import type { InstallmentPurchaseWithDetails } from "../api/use-installments";
import { getPurchaseStage } from "../lib/installments";
import { installmentTotals } from "../lib/installment-overview";
import { Card, CardContent } from "@/components/ui/card";
import { FigureTile } from "@/components/ui/figure-tile";
import { Skeleton } from "@/components/ui/skeleton";

const GRID_CLASS = "grid grid-cols-2 gap-3 motion-stagger";

/**
 * Whole-portfolio summary tiles. They answer "what do I owe", so purchases still
 * under consideration are left out, and the search box never narrows them.
 */
export function InstallmentStats({ purchases }: { purchases: InstallmentPurchaseWithDetails[] }) {
  const t = useTranslations("installments");

  const stats = useMemo(() => {
    const totals = installmentTotals(purchases);
    return {
      active: totals.active.length,
      completed: purchases.filter((p) => getPurchaseStage(p) === "completed").length,
      totalRemaining: totals.remaining,
      // One parcela of every active purchase: what the active purchases cost
      // each month. A sum, not an average — hence "per month".
      perMonth: totals.perMonth,
    };
  }, [purchases]);

  return (
    <div className={GRID_CLASS}>
      <FigureTile variant="strip" label={t("stillToPay")} value={stats.totalRemaining}>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("statsFootnote", { active: stats.active, completed: stats.completed })}
        </p>
      </FigureTile>
      <FigureTile
        variant="strip"
        label={t("perMonth")}
        hint={t("perMonthHint")}
        value={stats.perMonth}
      />
    </div>
  );
}

export function InstallmentStatsSkeleton() {
  return (
    <div className={GRID_CLASS}>
      {Array.from({ length: 2 }).map((_, i) => (
        <Card key={i}>
          <CardContent className="space-y-2 px-3 py-2.5 sm:p-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-3 w-40" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
