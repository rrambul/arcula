"use client";

import { useTranslations } from "next-intl";
import type { CreatePurchaseListItemInput } from "@arcula/shared-validators";
import { formatCurrency } from "@arcula/shared-utils";
import { IconLoader2 as Spinner } from "@tabler/icons-react";
import { lineTotal } from "../lib/purchase-list-math";

/** An item the quick-add row sent that the server hasn't answered yet: dimmed, with a spinner. */
export function PurchaseListPendingItemRow({ item }: { item: CreatePurchaseListItemInput }) {
  const t = useTranslations("purchaseLists");

  return (
    <li
      aria-busy="true"
      className="flex animate-fade-up items-center gap-3 px-4 py-3 text-muted-foreground"
    >
      <Spinner
        className="h-5 w-5 shrink-0 animate-spin text-primary motion-reduce:animate-none"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{item.name}</p>
        <p className="text-xs">{t("adding")}</p>
      </div>
      <p className="shrink-0 text-sm font-semibold tabular-nums">
        {formatCurrency(lineTotal(item))}
      </p>
    </li>
  );
}
