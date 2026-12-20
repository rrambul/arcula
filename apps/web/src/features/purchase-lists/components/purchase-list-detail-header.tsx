"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { PurchaseList } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import {
  IconArrowLeft as ArrowLeft,
  IconCalendarPlus as CalendarPlus,
  IconPencil as Pencil,
  IconTrash as Trash2,
} from "@tabler/icons-react";
import type { ItemFit } from "@/features/purchase-wishlist/api/use-purchase-list-fits";
import { hasPlannableTotal, plannedMonthOf } from "../lib/lists";
import { listProgress } from "../lib/purchase-list-math";
import { PurchaseListPlanStatus } from "./purchase-list-plan-status";
import { PurchaseListProgress } from "./purchase-list-progress";
import { PurchaseListSavingIndicator } from "./purchase-list-saving-indicator";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

interface Props {
  list: PurchaseList;
  /** Whether the list's wishlist entry fits its month, once known. */
  fit?: ItemFit;
  onRename: () => void;
  onDelete: () => void;
  onPlan: () => void;
}

const PLAN_HINT_ID = "purchase-list-plan-hint";

/**
 * Back link, name and notes, the list's actions, and one summary card: what is
 * left to buy (the number to act on) first, the total next to it, and the
 * progress under both. An empty list has no card and nothing to plan yet.
 */
export function PurchaseListDetailHeader({ list, fit, onRename, onDelete, onPlan }: Props) {
  const t = useTranslations("purchaseLists");
  const month = plannedMonthOf(list);
  const { remaining } = listProgress(list);
  const plannable = hasPlannableTotal(list);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/purchase-lists"
          className="inline-flex min-h-8 items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("backToLists")}
        </Link>
        <PurchaseListSavingIndicator />
      </div>

      <PageHeader title={list.name} description={list.notes ?? undefined}>
        {month ? (
          <PurchaseListPlanStatus month={month} fit={fit} className="justify-start" />
        ) : (
          <Button
            size="sm"
            variant={plannable ? "default" : "outline"}
            onClick={onPlan}
            disabled={!plannable}
            aria-describedby={plannable ? undefined : PLAN_HINT_ID}
          >
            <CalendarPlus className="mr-2 h-4 w-4" />
            {t("addToMonth")}
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={onRename}>
          <Pencil className="mr-2 h-4 w-4" />
          {t("rename")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="text-destructive"
          aria-label={t("deleteList")}
          onClick={onDelete}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </PageHeader>

      {!month && !plannable && (
        <p id={PLAN_HINT_ID} className="text-sm text-muted-foreground">
          {t("planNeedsItems")}
        </p>
      )}

      {list.items.length > 0 && (
        <Card className="animate-fade-up">
          <CardContent className="grid grid-cols-2 gap-x-4 gap-y-4 p-4 sm:grid-cols-[auto_auto_minmax(0,1fr)] sm:items-center sm:gap-x-10 sm:p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">{t("remaining")}</p>
              <AnimatedNumber
                value={remaining}
                format={formatCurrency}
                className="font-display mt-1 block text-2xl font-bold tabular-nums"
              />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">{t("total")}</p>
              <AnimatedNumber
                value={list.total}
                format={formatCurrency}
                className="mt-1 block text-lg font-semibold tabular-nums text-muted-foreground sm:mt-1.5"
              />
            </div>
            <PurchaseListProgress list={list} className="col-span-2 sm:col-span-1" />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
