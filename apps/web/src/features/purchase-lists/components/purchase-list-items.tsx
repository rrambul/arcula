"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { PurchaseList, PurchaseListItem } from "@arcula/shared-types";
import { usePendingListItems } from "../api/use-purchase-lists";
import { itemsForView, moveInView, openItemCount } from "../lib/purchase-list-math";
import { PurchaseListQuickAdd } from "./purchase-list-quick-add";
import { PurchaseListItemRow, type PurchaseListItemRowProps } from "./purchase-list-item-row";
import { PurchaseListPendingItemRow } from "./purchase-list-pending-item-row";
import { PurchaseListItemsToolbar } from "./purchase-list-items-toolbar";
import { Card } from "@/components/ui/card";

/** Rows past this one enter together with it, so a long list doesn't trickle in. */
const MAX_STAGGERED_ROWS = 8;
const STAGGER_MS = 40;

type RowHandlers = Pick<
  PurchaseListItemRowProps,
  "reorderPending" | "onToggleBought" | "onMove" | "onEdit" | "onDelete"
>;

interface Props extends RowHandlers {
  list: PurchaseList;
  /** Show bought items after the rest (the view only; positions stay). */
  boughtLast: boolean;
  onBoughtLastChange: (on: boolean) => void;
  onMarkAll: () => void;
}

/**
 * The items card: the quick-add row, the view toolbar, the items (plus any still
 * being added), or the empty state.
 */
export function PurchaseListItems({
  list,
  boughtLast,
  onBoughtLastChange,
  onMarkAll,
  ...handlers
}: Props) {
  const t = useTranslations("purchaseLists");
  const pending = usePendingListItems(list.id);
  // Only the rows on screen when the list first shows slide in one after the
  // other. A row added later already came in as its pending placeholder, so
  // animating the real one again would make it jump twice.
  const [firstIds] = useState(() => new Set(list.items.map((item) => item.id)));

  const enterDelay = (item: PurchaseListItem, index: number) =>
    firstIds.has(item.id) ? Math.min(index, MAX_STAGGERED_ROWS) * STAGGER_MS : undefined;
  const shown = itemsForView(list.items, boughtLast);
  const canMove = (item: PurchaseListItem, direction: "up" | "down") =>
    moveInView(list.items, item.id, direction, boughtLast) !== null;

  return (
    <Card className="animate-fade-up overflow-hidden">
      <h2 className="sr-only">{t("itemsHeading")}</h2>
      <PurchaseListQuickAdd listId={list.id} focusOnMount={list.items.length === 0} />
      {list.items.length === 0 && pending.length === 0 ? (
        <div role="status" className="animate-fade-up px-4 py-10 text-center">
          <p className="font-medium">{t("emptyItems")}</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            {t("emptyItemsDescription")}
          </p>
        </div>
      ) : (
        <>
          {list.items.length > 0 && (
            <PurchaseListItemsToolbar
              boughtLast={boughtLast}
              onBoughtLastChange={onBoughtLastChange}
              canMarkAll={openItemCount(list.items) > 0}
              onMarkAll={onMarkAll}
            />
          )}
          <ul className="divide-y">
            {shown.map((item, index) => (
              <PurchaseListItemRow
                key={item.id}
                item={item}
                isFirst={!canMove(item, "up")}
                isLast={!canMove(item, "down")}
                enterDelay={enterDelay(item, index)}
                {...handlers}
              />
            ))}
            {pending.map((item, index) => (
              // Pending adds have no id yet; they stay in the order they were sent.
              <PurchaseListPendingItemRow key={`pending-${index}`} item={item} />
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
