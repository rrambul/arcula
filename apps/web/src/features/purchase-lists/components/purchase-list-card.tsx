"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { PurchaseList } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import {
  IconCalendarPlus as CalendarPlus,
  IconChevronRight as ChevronRight,
} from "@tabler/icons-react";
import type { ItemFit } from "@/features/purchase-wishlist/api/use-purchase-list-fits";
import { hasPlannableTotal, plannedMonthOf } from "../lib/lists";
import { PurchaseListProgress } from "./purchase-list-progress";
import { PurchaseListPlanStatus } from "./purchase-list-plan-status";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/**
 * One list on the overview: name, count, total, bought progress and where it's
 * planned (and whether it fits there). An empty list says so in one line instead
 * of a row of zeros, and has nothing to plan yet.
 */
export function PurchaseListCard({
  list,
  fit,
  onPlan,
}: {
  list: PurchaseList;
  /** Whether the list's wishlist entry fits its month, once known. */
  fit?: ItemFit;
  onPlan: (list: PurchaseList) => void;
}) {
  const t = useTranslations("purchaseLists");
  const month = plannedMonthOf(list);
  const empty = list.items.length === 0;

  return (
    <Card className="group relative flex flex-col transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:hover:translate-y-0">
      <CardContent className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {/* The stretched link makes the whole card open the list; the
                footer controls sit above it (z-10) so they stay clickable. */}
            <Link
              href={`/purchase-lists/${list.id}`}
              className="font-display text-lg font-semibold leading-tight after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {list.name}
            </Link>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t("itemCount", { count: list.items.length })}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {!empty && (
              <AnimatedNumber
                value={list.total}
                format={formatCurrency}
                className="font-display text-lg font-semibold tabular-nums text-foreground"
              />
            )}
            <ChevronRight
              className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </div>
        </div>

        {list.notes && <p className="line-clamp-2 text-sm text-muted-foreground">{list.notes}</p>}

        {empty ? (
          <p className="mt-auto text-sm text-muted-foreground">{t("emptyListLine")}</p>
        ) : (
          <PurchaseListProgress list={list} className="mt-auto" />
        )}

        {(month || hasPlannableTotal(list)) && (
          <div className="relative z-10 flex items-center justify-end">
            {month ? (
              <PurchaseListPlanStatus month={month} fit={fit} />
            ) : (
              <Button variant="outline" size="sm" onClick={() => onPlan(list)}>
                <CalendarPlus className="mr-2 h-4 w-4" />
                {t("addToMonth")}
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
