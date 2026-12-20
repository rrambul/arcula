"use client";

import { useTranslations } from "next-intl";
import type { PurchaseWishlistItem } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import {
  IconArrowBackUp as ArrowCounterClockwise,
  IconCircleCheckFilled,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useFormatDay } from "@/lib/use-format-day";
import { useWishlistActions } from "./wishlist-actions-context";

/** One bought item: struck-through title, price, purchase date and an undo button. */
export function WishlistBoughtRow({
  item,
  className,
}: {
  item: PurchaseWishlistItem;
  className?: string;
}) {
  const t = useTranslations("wishlist");
  const formatDay = useFormatDay();
  const { onMarkNotPurchased } = useWishlistActions();

  return (
    <div
      className={cn(
        "flex flex-col gap-1 py-2 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4",
        className,
      )}
    >
      <div className="flex min-w-0 flex-col">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <IconCircleCheckFilled className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="truncate line-through">{item.title}</span>
        </span>
        {item.description && (
          <span className="truncate text-xs text-muted-foreground">{item.description}</span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <div className="text-sm tabular-nums text-muted-foreground">
          {formatCurrency(item.price)}
        </div>
        {/* Only items marked purchased since the date was recorded have
            one — saying nothing beats inventing a day from updatedAt. */}
        {item.purchasedAt && (
          <div className="text-xs text-muted-foreground">
            {t("purchasedOn", { date: formatDay(item.purchasedAt) })}
          </div>
        )}
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("markNotPurchased")}
          onClick={() => onMarkNotPurchased(item)}
        >
          <ArrowCounterClockwise className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
