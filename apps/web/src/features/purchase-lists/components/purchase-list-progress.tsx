"use client";

import { useTranslations } from "next-intl";
import type { PurchaseList } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import { listProgress } from "../lib/purchase-list-math";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

/**
 * Bought vs total as a bar, with "R$ x of R$ y bought" and the item count
 * stacked under it: side by side, the amounts were cut off on a narrow card.
 */
export function PurchaseListProgress({
  list,
  className,
}: {
  list: Pick<PurchaseList, "items" | "total" | "boughtTotal">;
  className?: string;
}) {
  const t = useTranslations("purchaseLists");
  const progress = listProgress(list);
  const done = progress.itemCount > 0 && progress.boughtCount === progress.itemCount;
  const label = t("boughtOf", {
    bought: formatCurrency(list.boughtTotal),
    total: formatCurrency(list.total),
  });

  return (
    <div className={cn("space-y-1.5", className)}>
      <Progress
        value={progress.percent}
        aria-label={label}
        indicatorClassName={done ? "bg-emerald-500" : undefined}
      />
      <div className="space-y-0.5 text-xs tabular-nums text-muted-foreground">
        <p>{label}</p>
        <p>{t("itemsBought", { bought: progress.boughtCount, count: progress.itemCount })}</p>
      </div>
    </div>
  );
}
