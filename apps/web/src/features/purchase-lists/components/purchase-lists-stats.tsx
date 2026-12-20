"use client";

import { useTranslations } from "next-intl";
import type { PurchaseList } from "@arcula/shared-types";
import { listsOverview } from "../lib/lists";
import { FigureTile } from "@/components/ui/figure-tile";

const SUB_CLASS = "mt-1 text-xs text-muted-foreground";
/** A smaller figure on a phone, so "R$ 22.508,70" stays inside a half-width tile. */
const VALUE_SIZE = "text-xl sm:text-2xl";

/** The overview's strip: how many lists, and what's still to buy across them. */
export function PurchaseListsStats({ lists }: { lists: PurchaseList[] }) {
  const t = useTranslations("purchaseLists");
  const overview = listsOverview(lists);

  return (
    <div className="motion-stagger grid grid-cols-2 gap-3 sm:gap-4">
      <FigureTile
        variant="display"
        label={t("statLists")}
        value={overview.listCount}
        tone={VALUE_SIZE}
        format={(n) => String(Math.round(n))}
      >
        <p className={SUB_CLASS}>{t("statListsSub", { count: overview.plannedCount })}</p>
      </FigureTile>
      <FigureTile variant="display" label={t("statToBuy")} value={overview.toBuy} tone={VALUE_SIZE}>
        <p className={SUB_CLASS}>{t("statToBuySub", { count: overview.openItems })}</p>
      </FigureTile>
    </div>
  );
}
