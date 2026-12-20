"use client";

import Link from "next/link";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import {
  IconCalendar as Calendar,
  IconGripVertical as GripVertical,
  IconLink as LinkIco,
  IconListCheck as ListCheck,
  IconTarget as Target,
} from "@tabler/icons-react";
import type { ItemFit } from "../lib/fit";
import { TIER_COLORS, TIER_LABEL_KEY, normalizeTier } from "@/lib/wishlist-tiers";
import { WishlistPaymentBadge } from "./wishlist-payment-badge";
import { WishlistRowActions, type WishlistRowActionsProps } from "./wishlist-row-actions";
import { FitChip } from "@/components/ui/fit-chip";
import { cn } from "@/lib/utils";
import { useFormatDay } from "@/lib/use-format-day";

interface WishlistRowProps extends WishlistRowActionsProps {
  fundName?: string;
  fit?: ItemFit;
  /** Item count of the purchase list this entry stands for, when it is one and the lists loaded. */
  listItemCount?: number;
}

const DRAG_HANDLE_CLASS = [
  "flex h-11 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-md",
  "text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:cursor-grabbing sm:h-8",
].join(" ");

/** The small links on the details line: 24px tall so a finger or cursor can hit them. */
const CHIP_LINK_CLASS =
  "inline-flex min-h-6 items-center gap-1 rounded-full px-2 py-0.5 transition-colors";

/**
 * One wishlist item. The title leads on its own line with the details under it,
 * the price and its fit sit in their own right-hand column, and the actions
 * last. On a phone the price, fit and actions share one line under the details.
 */
export function WishlistRow({ fundName, fit, listItemCount, ...actionProps }: WishlistRowProps) {
  const { item, index } = actionProps;
  const t = useTranslations("wishlist");
  const formatDay = useFormatDay();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    attributes: { roleDescription: t("draggableItem") },
  });
  const tier = normalizeTier(item.tier);

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2 gap-y-2 rounded-md px-4 py-3 text-sm transition-colors hover:bg-muted/40",
        "sm:grid-cols-[auto_minmax(12rem,1fr)_auto_auto] sm:items-center sm:gap-x-4 sm:gap-y-1",
        isDragging && "relative z-10 bg-muted/60 shadow-md",
      )}
    >
      <div className="flex items-center gap-1 sm:row-span-2">
        <button
          type="button"
          aria-label={t("dragToReorder")}
          className={DRAG_HANDLE_CLASS}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 px-1.5 text-xs font-semibold tabular-nums text-primary">
          {index + 1}
        </span>
      </div>

      <div className="min-w-0 space-y-1 pt-2.5 sm:row-span-2 sm:pt-0">
        <p className="line-clamp-2 break-words font-medium text-foreground">{item.title}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1 whitespace-nowrap">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: TIER_COLORS[tier] }}
              aria-hidden="true"
            />
            {t(TIER_LABEL_KEY[tier])}
          </span>
          <span className="flex items-center gap-1 whitespace-nowrap">
            <Calendar className="h-3 w-3" aria-hidden="true" />
            {formatDay(item.plannedDate)}
          </span>
          <WishlistPaymentBadge item={item} />
          {item.transactionId && (
            <span className="flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-600/10 px-2 py-0.5 text-emerald-700 dark:text-emerald-400">
              <LinkIco className="h-3 w-3 shrink-0" aria-hidden="true" />
              {t("scheduledBadge")}
            </span>
          )}
          {item.purchaseListId && (
            <Link
              href={`/purchase-lists/${item.purchaseListId}`}
              className={cn(
                CHIP_LINK_CLASS,
                "whitespace-nowrap bg-sky-600/10 text-sky-700 hover:bg-sky-600/20 dark:text-sky-400",
              )}
            >
              <ListCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
              {listItemCount === undefined
                ? t("listBadgeNoCount")
                : t("listBadge", { count: listItemCount })}
            </Link>
          )}
          {fundName && (
            <Link
              href="/funds"
              title={fundName}
              className={cn(
                CHIP_LINK_CLASS,
                "max-w-[12rem] bg-primary/10 text-primary hover:bg-primary/20",
              )}
            >
              <Target className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{fundName}</span>
            </Link>
          )}
        </div>
      </div>

      {/* On a phone: price and actions on one line, the fit under them across
          the row. From `sm` up, `contents` hands the three to the row's grid:
          price over fit in the third column, actions in the fourth. */}
      <div className="col-span-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 sm:contents">
        <span
          className={cn(
            "whitespace-nowrap font-semibold tabular-nums text-foreground sm:col-start-3 sm:row-start-1 sm:justify-self-end sm:text-base",
            fit ? "sm:self-end" : "sm:row-span-2",
          )}
        >
          {formatCurrency(item.price)}
        </span>
        <div className="sm:col-start-4 sm:row-span-2 sm:row-start-1">
          <WishlistRowActions {...actionProps} />
        </div>
        {fit && (
          <FitChip
            fit={fit}
            className="col-span-2 justify-self-start sm:col-span-1 sm:col-start-3 sm:row-start-2 sm:self-start sm:justify-self-end"
          />
        )}
      </div>
    </div>
  );
}
