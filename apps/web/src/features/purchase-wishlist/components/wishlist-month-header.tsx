"use client";

import { useDroppable } from "@dnd-kit/core";
import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import {
  IconChevronDown as DownIcon,
  IconChevronUp as UpIcon,
  IconListCheck as ListCheck,
} from "@tabler/icons-react";
import { monthFitLine, type MonthFit } from "../lib/fit";
import { monthDropId } from "../lib/list";
import { Button } from "@/components/ui/button";
import { InfoHint } from "@/components/ui/info-hint";
import { cn } from "@/lib/utils";

interface WishlistMonthHeaderProps {
  month: string;
  label: string;
  count: number;
  /** What leaves the month: one installment of each item in installments, earlier months' included. */
  total: number;
  /** The full price of the month's own items. Shown next to `total` when the two differ. */
  fullPrice?: number;
  /** Items bought in this month, and what they cost. */
  boughtCount: number;
  boughtTotal: number;
  /** False for a month that only lists bought items: nothing may be dropped there. */
  droppable?: boolean;
  fit?: MonthFit;
  /** Set for a month whose bought rows can be hidden: whether they show now, and the toggle. */
  expanded?: boolean;
  onToggle?: () => void;
  /** Set when a purchase list can still be planned: opens that dialog with this month prefilled. */
  onAddList?: () => void;
}

/**
 * Month section header — also a drop target: dropping an item on it moves the
 * item to that month (appended at the end of the section). Under the month's
 * name, one labeled line spells out its fit so the figures add up: what is free,
 * what is still to buy, what earlier items still pay in installments (and what
 * is already scheduled, which "free" has already taken off), and what is left
 * or missing.
 */
export function WishlistMonthHeader({
  month,
  label,
  count,
  total,
  fullPrice,
  boughtCount,
  boughtTotal,
  droppable = true,
  fit,
  expanded,
  onToggle,
  onAddList,
}: WishlistMonthHeaderProps) {
  const t = useTranslations("wishlist");
  const { setNodeRef, isOver } = useDroppable({ id: monthDropId(month), disabled: !droppable });
  // A month with only bought items has nothing left to plan: no fit line, no R$ 0,00.
  const line = fit && count > 0 ? monthFitLine(fit, total) : null;
  const over = line ? line.leftover < 0 : false;
  // Installments make what leaves the month differ from the price tags.
  const showFullPrice = fullPrice !== undefined && Math.abs(fullPrice - total) >= 0.005;
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "space-y-1 bg-muted/40 px-4 py-2.5 transition-colors",
        isOver && "bg-primary/10 ring-1 ring-inset ring-primary/40",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <h3 className="text-sm font-semibold text-foreground">{label}</h3>
          {count > 0 && (
            <span className="text-xs text-muted-foreground">{t("monthItems", { count })}</span>
          )}
          {boughtCount > 0 && (
            <span className="text-xs text-muted-foreground">
              {t("monthBought", { count: boughtCount, amount: formatCurrency(boughtTotal) })}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {count > 0 && (
            <span className="mr-1 flex flex-col items-end">
              <span className="text-sm font-semibold tabular-nums text-foreground">
                {formatCurrency(total)}
              </span>
              {showFullPrice && (
                <span className="text-xs tabular-nums text-muted-foreground">
                  {t("monthFullPrice", { amount: formatCurrency(fullPrice) })}
                </span>
              )}
            </span>
          )}
          {onAddList && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-primary"
              aria-label={t("addListToMonth", { month: label })}
              title={t("addListToMonth", { month: label })}
              onClick={onAddList}
            >
              <ListCheck className="h-4 w-4" />
            </Button>
          )}
          {onToggle && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              aria-label={`${expanded ? t("collapse") : t("expand")} ${label}`}
              aria-expanded={expanded}
              onClick={onToggle}
            >
              {expanded ? <UpIcon className="h-4 w-4" /> : <DownIcon className="h-4 w-4" />}
            </Button>
          )}
        </div>
      </div>
      {line && (
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs tabular-nums text-muted-foreground">
          <span>{t("monthFitFree", { amount: formatCurrency(line.available) })}</span>
          <InfoHint label={t("monthFreeTerm")} text={t("monthAvailableHint")} />
          <span aria-hidden="true">·</span>
          <span>
            {t("monthFitToBuy", { amount: formatCurrency(line.toBuy) })}
            {line.scheduled > 0 &&
              ` (${t("monthFitScheduled", { amount: formatCurrency(line.scheduled) })})`}
          </span>
          {line.carried > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{t("monthFitCarried", { amount: formatCurrency(line.carried) })}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span
            className={cn(
              "font-medium",
              over ? "text-red-700 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400",
            )}
          >
            {over
              ? t("monthFitShort", { amount: formatCurrency(-line.leftover) })
              : t("monthFitLeft", { amount: formatCurrency(line.leftover) })}
          </span>
        </p>
      )}
    </div>
  );
}
