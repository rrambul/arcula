"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { IconChecks as Checks } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

/**
 * Above the items: whether bought items show at the end (a per-browser view
 * choice), and "mark all as bought" while anything is left to buy.
 */
export function PurchaseListItemsToolbar({
  boughtLast,
  onBoughtLastChange,
  canMarkAll,
  onMarkAll,
}: {
  boughtLast: boolean;
  onBoughtLastChange: (on: boolean) => void;
  canMarkAll: boolean;
  onMarkAll: () => void;
}) {
  const t = useTranslations("purchaseLists");
  const switchId = useId();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2">
      <label htmlFor={switchId} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
        <Switch id={switchId} checked={boughtLast} onCheckedChange={onBoughtLastChange} />
        {t("boughtLast")}
      </label>
      {canMarkAll && (
        <Button variant="ghost" size="sm" onClick={onMarkAll}>
          <Checks className="mr-2 h-4 w-4" aria-hidden="true" />
          {t("markAllBought")}
        </Button>
      )}
    </div>
  );
}
