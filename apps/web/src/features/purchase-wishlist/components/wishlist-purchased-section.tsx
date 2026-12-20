"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { PurchaseWishlistItem } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import { IconChevronDown as DownIcon, IconChevronUp as UpIcon } from "@tabler/icons-react";
import { sumPrices } from "../lib/list";
import { WishlistBoughtRow } from "./wishlist-bought-row";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/**
 * Collapsible list of bought items with no purchase date (marked before the
 * date was saved). Items with a date show in their month in the main list.
 */
export function WishlistPurchasedSection({ items }: { items: PurchaseWishlistItem[] }) {
  const t = useTranslations("wishlist");
  const [open, setOpen] = useState(false);
  const total = useMemo(() => sumPrices(items), [items]);

  if (items.length === 0) return null;

  return (
    <Card className="animate-fade-up">
      <CardContent className="pt-6">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold">{t("purchased", { count: items.length })}</h2>
            <p className="text-xs text-muted-foreground">{t("purchasedNoDateHint")}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold tabular-nums text-foreground">
              {formatCurrency(total)}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label={open ? t("collapse") : t("expand")}
              aria-expanded={open}
              onClick={() => setOpen((s) => !s)}
            >
              {open ? <UpIcon className="h-4 w-4" /> : <DownIcon className="h-4 w-4" />}
            </Button>
          </div>
        </div>
        {open && (
          <div className="mt-4 divide-y">
            {items.map((it) => (
              <WishlistBoughtRow key={it.id} item={it} />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
