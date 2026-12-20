"use client";

import type { ItemFit } from "@/features/purchase-wishlist/api/use-purchase-list-fits";
import { FitChip } from "@/components/ui/fit-chip";
import { PurchaseListPlannedBadge } from "./purchase-list-planned-badge";
import { cn } from "@/lib/utils";

/**
 * Where a planned list sits and whether it fits there: the month badge, and the
 * same "fits / doesn't fit" verdict its entry shows on the wishlist (none while
 * it loads, or for a month with no income recorded).
 */
export function PurchaseListPlanStatus({
  month,
  fit,
  className,
}: {
  month: string;
  fit?: ItemFit;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center justify-end gap-2", className)}>
      {fit && <FitChip fit={fit} />}
      <PurchaseListPlannedBadge month={month} />
    </div>
  );
}
