"use client";

import { Fragment, useMemo, useState } from "react";
import { toast } from "sonner";
import { useLocale, useTranslations } from "next-intl";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import type { PurchaseWishlistItem } from "@arcula/shared-types";
import { formatCurrency, toMonthString } from "@arcula/shared-utils";
import { useMoveWishlistItemMonth, useReorderWishlist } from "../api/use-purchase-wishlist";
import { computeMonthDrop, shiftToMonth, type MonthSection } from "../lib/move-month";
import { nextMonthKey, plannedMonthKey } from "@/lib/planned-month-key";
import { formatMonthLabel } from "@/lib/month-label";
import type { MonthFit } from "../lib/fit";
import type { MonthlyWishlistSpend } from "../lib/monthly";
import { parseMonthDropId, sumPrices, swapWithinSection, toMonthDropTarget } from "../lib/list";
import { mergeBoughtIntoMonths, startsCollapsed } from "../lib/bought";
import { WishlistBoughtRow } from "./wishlist-bought-row";
import { WishlistMonthHeader } from "./wishlist-month-header";
import { WishlistMonthDropZone } from "./wishlist-month-drop-zone";
import { WishlistRow } from "./wishlist-row";

interface WishlistMonthListProps {
  /** Every item, in global position order — reorders are persisted against it. */
  orderedItems: PurchaseWishlistItem[];
  /** The active tab's items, grouped by planned month. */
  sections: MonthSection<PurchaseWishlistItem>[];
  /** The active tab's bought items that have a purchase date; each joins its purchase month. */
  bought: PurchaseWishlistItem[];
  fitByMonth: Map<string, MonthFit>;
  /** What leaves each month, installments spread over their months (see `computeMonthlySpend`). */
  spendByMonth: Map<string, MonthlyWishlistSpend>;
  fundNameById: Map<string, string>;
  /** Item count per purchase list id, for the badge on a list's entry. */
  listCountById: Map<string, number>;
  total: number;
  /** Set when a purchase list can still be planned: each month header offers it for that month. */
  onAddListToMonth?: (month: string) => void;
}

/**
 * The active tab's items as month sections, reorderable by drag and drop or by
 * the up/down arrows, and movable between months. Bought items show in the
 * month they were bought, after the planned ones; they don't drag and don't
 * count in the month's fit or total.
 */
export function WishlistMonthList({
  orderedItems,
  sections,
  bought,
  fitByMonth,
  spendByMonth,
  fundNameById,
  listCountById,
  total,
  onAddListToMonth,
}: WishlistMonthListProps) {
  const t = useTranslations("wishlist");
  const locale = useLocale();
  const reorderMutation = useReorderWishlist();
  const moveMonthMutation = useMoveWishlistItemMonth();

  const visibleSequence = useMemo(() => sections.flatMap((s) => s.items), [sections]);
  const blocks = useMemo(() => mergeBoughtIntoMonths(sections, bought), [sections, bought]);
  // Past months with only bought items show just their header until opened.
  const currentMonth = toMonthString(new Date());
  const [openedMonths, setOpenedMonths] = useState<ReadonlySet<string>>(() => new Set());
  const toggleMonth = (month: string) =>
    setOpenedMonths((prev) => {
      const next = new Set(prev);
      if (next.has(month)) next.delete(month);
      else next.add(month);
      return next;
    });
  const monthLabel = useMemo(
    () => (monthKey: string) => formatMonthLabel(monthKey, locale, "short"),
    [locale],
  );

  // While dragging we expose an extra empty drop zone for the month after the
  // last section, so items can be pushed into a month that has no items yet.
  const [isDraggingItem, setIsDraggingItem] = useState(false);
  const lastSection = sections[sections.length - 1];
  const trailingMonth = lastSection ? nextMonthKey(lastSection.month) : null;
  // A month with only bought items is not a drop target: dropping there would
  // move a planned item into a month that is already over. The one exception is
  // the month after the last planned section — its header takes the place of
  // the trailing drop zone, since two droppables can't share one id.
  const trailingHasBlock = blocks.some((b) => b.month === trailingMonth);
  const acceptsDrop = (block: { month: string; planned: unknown[] }) =>
    block.planned.length > 0 || block.month === trailingMonth;

  const handleMoveWithinMonth = (item: PurchaseWishlistItem, direction: "up" | "down") => {
    const orderedIds = swapWithinSection(orderedItems, sections, item.id, direction);
    if (!orderedIds) return;
    // Optimistic: a failure rolls the order back in the hook, and the global
    // mutation handler shows the error.
    reorderMutation.mutate(orderedIds);
  };

  const handleMoveToMonth = (item: PurchaseWishlistItem, targetMonth: string) => {
    moveMonthMutation.mutate(
      { id: item.id, plannedDate: shiftToMonth(item.plannedDate, targetMonth) },
      { onSuccess: () => toast.success(t("movedToMonth", { month: monthLabel(targetMonth) })) },
    );
  };

  const handlePushNextMonth = (item: PurchaseWishlistItem) => {
    const currentMonth = plannedMonthKey(item.plannedDate);
    handleMoveToMonth(item, nextMonthKey(currentMonth));
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragStart = () => setIsDraggingItem(true);
  const handleDragCancel = () => setIsDraggingItem(false);

  const handleDragEnd = (event: DragEndEvent) => {
    setIsDraggingItem(false);
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const target = toMonthDropTarget(over.id);
    const result = computeMonthDrop(orderedItems, visibleSequence, String(active.id), target);
    if (!result) return;
    // Month change first, then the reorder: both are optimistic and share a
    // mutation scope, so the server sees them in this order.
    if (result.plannedDate) {
      moveMonthMutation.mutate({ id: String(active.id), plannedDate: result.plannedDate });
      const movedTo = plannedMonthKey(result.plannedDate);
      toast.success(t("movedToMonth", { month: monthLabel(movedTo) }));
    }
    if (result.orderedIds) reorderMutation.mutate(result.orderedIds);
  };

  // Localized screen-reader instructions/announcements (dnd-kit defaults are
  // English-only and announce raw UUIDs).
  const dragTitle = (id: string | number) =>
    orderedItems.find((i) => i.id === String(id))?.title ?? "";
  const dragPosition = (id: string | number) =>
    visibleSequence.findIndex((i) => i.id === String(id)) + 1;
  const dragAnnouncements: Announcements = {
    onDragStart: ({ active }) => t("dragStarted", { title: dragTitle(active.id) }),
    onDragOver: ({ active, over }) => {
      if (!over) return undefined;
      const month = parseMonthDropId(over.id);
      return month
        ? t("dragOverMonth", { title: dragTitle(active.id), month: monthLabel(month) })
        : t("dragOver", {
            title: dragTitle(active.id),
            position: dragPosition(over.id),
            total: visibleSequence.length,
          });
    },
    onDragEnd: ({ active, over }) => {
      if (!over) return t("dragDroppedNoTarget", { title: dragTitle(active.id) });
      const month = parseMonthDropId(over.id);
      return month
        ? t("dragDroppedMonth", { title: dragTitle(active.id), month: monthLabel(month) })
        : t("dragDropped", {
            title: dragTitle(active.id),
            position: dragPosition(over.id),
            total: visibleSequence.length,
          });
    },
    onDragCancel: ({ active }) => t("dragCanceled", { title: dragTitle(active.id) }),
  };
  const dragAccessibility = {
    screenReaderInstructions: { draggable: t("dragInstructions") },
    announcements: dragAnnouncements,
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis, restrictToParentElement]}
      accessibility={dragAccessibility}
      onDragStart={handleDragStart}
      onDragCancel={handleDragCancel}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={visibleSequence.map((item) => item.id)}
        strategy={verticalListSortingStrategy}
      >
        {/* Headers and rows must stay siblings in this one container:
            restrictToParentElement confines the drag to it, and a
            per-section wrapper would block cross-month drags. */}
        <div className="divide-y">
          {blocks.map((block) => {
            const collapsible = startsCollapsed(block, currentMonth);
            const showBought = !collapsible || openedMonths.has(block.month);
            return (
              <Fragment key={block.month}>
                <WishlistMonthHeader
                  month={block.month}
                  label={monthLabel(block.month)}
                  count={block.planned.length}
                  total={spendByMonth.get(block.month)?.total ?? sumPrices(block.planned)}
                  fullPrice={sumPrices(block.planned)}
                  boughtCount={block.bought.length}
                  boughtTotal={sumPrices(block.bought)}
                  droppable={acceptsDrop(block)}
                  fit={fitByMonth.get(block.month)}
                  expanded={collapsible ? showBought : undefined}
                  onToggle={collapsible ? () => toggleMonth(block.month) : undefined}
                  onAddList={
                    onAddListToMonth && block.month >= currentMonth
                      ? () => onAddListToMonth(block.month)
                      : undefined
                  }
                />
                {block.planned.map((item, idx) => (
                  <WishlistRow
                    key={item.id}
                    item={item}
                    index={idx}
                    itemCount={block.planned.length}
                    fit={fitByMonth.get(block.month)?.byItem.get(item.id)}
                    fundName={item.fundId ? fundNameById.get(item.fundId) : undefined}
                    listItemCount={
                      item.purchaseListId ? listCountById.get(item.purchaseListId) : undefined
                    }
                    reorderPending={reorderMutation.isPending}
                    onMove={handleMoveWithinMonth}
                    onPushNextMonth={handlePushNextMonth}
                  />
                ))}
                {showBought &&
                  block.bought.map((item) => (
                    <WishlistBoughtRow key={item.id} item={item} className="px-4" />
                  ))}
              </Fragment>
            );
          })}
          {isDraggingItem && trailingMonth && !trailingHasBlock && (
            <WishlistMonthDropZone
              month={trailingMonth}
              label={t("dropToMoveToMonth", { month: monthLabel(trailingMonth) })}
            />
          )}
          {visibleSequence.length > 0 && (
            <div className="flex items-center justify-between rounded-b-lg bg-muted/30 px-4 py-3">
              <span className="text-sm font-medium text-muted-foreground">{t("total")}</span>
              <span className="font-display text-base font-semibold tabular-nums text-foreground">
                {formatCurrency(total)}
              </span>
            </div>
          )}
        </div>
      </SortableContext>
    </DndContext>
  );
}
