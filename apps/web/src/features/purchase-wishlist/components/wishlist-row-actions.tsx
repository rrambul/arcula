"use client";

import { useTranslations } from "next-intl";
import type { PurchaseWishlistItem } from "@arcula/shared-types";
import {
  IconArrowBarRight as ArrowLineRight,
  IconCalendarPlus as CalendarPlus,
  IconChevronDown as ChevronDown,
  IconChevronUp as ChevronUp,
  IconDots as Dots,
  IconUnlink as Unlink,
  IconPencil as Pencil,
  IconShoppingBag as ShoppingBag,
  IconTrash as Trash2,
  type Icon,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useWishlistActions } from "./wishlist-actions-context";

export interface WishlistRowActionsProps {
  item: PurchaseWishlistItem;
  index: number;
  itemCount: number;
  reorderPending: boolean;
  onMove: (item: PurchaseWishlistItem, direction: "up" | "down") => void;
  onPushNextMonth: (item: PurchaseWishlistItem) => void;
}

interface MenuAction {
  key: string;
  label: string;
  icon: Icon;
  onSelect: () => void;
  className?: string;
  disabled?: boolean;
}

/**
 * The row's actions: "Bought it", the one people reach for, as a labeled
 * button, and everything else in a labeled "More actions" menu. Drag and the
 * keyboard drag on the handle still reorder too.
 */
export function WishlistRowActions({
  item,
  index,
  itemCount,
  reorderPending,
  onMove,
  onPushNextMonth,
}: WishlistRowActionsProps) {
  const { onMarkPurchased, onSchedule, onUnschedule, onEdit, onDelete } = useWishlistActions();
  const t = useTranslations("wishlist");
  const tc = useTranslations("common");

  const groups: MenuAction[][] = [
    [
      item.transactionId
        ? {
            key: "unschedule",
            label: t("unschedule"),
            icon: Unlink,
            onSelect: () => onUnschedule(item),
          }
        : {
            key: "schedule",
            label: t("schedule"),
            icon: CalendarPlus,
            onSelect: () => onSchedule(item),
          },
    ],
    [
      {
        key: "up",
        label: t("moveUp"),
        icon: ChevronUp,
        onSelect: () => onMove(item, "up"),
        disabled: index === 0 || reorderPending,
      },
      {
        key: "down",
        label: t("moveDown"),
        icon: ChevronDown,
        onSelect: () => onMove(item, "down"),
        disabled: index === itemCount - 1 || reorderPending,
      },
      {
        key: "next-month",
        label: t("pushToNextMonth"),
        icon: ArrowLineRight,
        onSelect: () => onPushNextMonth(item),
      },
    ],
    [
      { key: "edit", label: tc("edit"), icon: Pencil, onSelect: () => onEdit(item) },
      {
        key: "delete",
        label: tc("delete"),
        icon: Trash2,
        onSelect: () => onDelete(item),
        className: "text-destructive focus:text-destructive",
      },
    ],
  ];

  return (
    <div className="flex shrink-0 items-center justify-end gap-1">
      <Button
        variant="outline"
        size="sm"
        className="h-11 sm:h-8"
        onClick={() => onMarkPurchased(item)}
        aria-label={`${t("boughtIt")}: ${item.title}`}
      >
        <ShoppingBag className="mr-1.5 h-4 w-4" aria-hidden="true" />
        {t("boughtIt")}
      </Button>
      {/* Not modal: an item opens a dialog, and a modal menu closing under an
          opening dialog can leave the page locked against the pointer. */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11 sm:h-8 sm:w-8"
            aria-label={t("moreActions", { title: item.title })}
          >
            <Dots className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {groups.map((group, groupIndex) => [
            groupIndex > 0 && <DropdownMenuSeparator key={`sep-${groupIndex}`} />,
            ...group.map(({ key, label, icon: ActionIcon, onSelect, className, disabled }) => (
              <DropdownMenuItem
                key={key}
                disabled={disabled}
                onSelect={onSelect}
                className={className}
              >
                <ActionIcon aria-hidden="true" />
                {label}
              </DropdownMenuItem>
            )),
          ])}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
