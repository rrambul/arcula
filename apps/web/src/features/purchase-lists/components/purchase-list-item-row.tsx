"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import type { PurchaseListItem } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import {
  IconBuildingStore as Store,
  IconChevronDown as ChevronDown,
  IconChevronUp as ChevronUp,
  IconExternalLink as ExternalLink,
  IconPencil as Pencil,
  IconTrash as Trash2,
  type Icon,
} from "@tabler/icons-react";
import { lineTotal } from "../lib/purchase-list-math";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

export interface PurchaseListItemRowProps {
  item: PurchaseListItem;
  isFirst: boolean;
  isLast: boolean;
  reorderPending: boolean;
  onToggleBought: (item: PurchaseListItem) => void;
  onMove: (item: PurchaseListItem, direction: "up" | "down") => void;
  onEdit: (item: PurchaseListItem) => void;
  onDelete: (item: PurchaseListItem) => void;
  /** Slide in on mount after this many ms; undefined renders the row in place. */
  enterDelay?: number;
}

interface RowAction {
  key: string;
  label: string;
  icon: Icon;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}

/** One item: bought tick, name, store, link, notes, qty × unit = line total, and its actions. */
export function PurchaseListItemRow({
  item,
  isFirst,
  isLast,
  reorderPending,
  onToggleBought,
  onMove,
  onEdit,
  onDelete,
  enterDelay,
}: PurchaseListItemRowProps) {
  const t = useTranslations("purchaseLists");
  const tc = useTranslations("common");
  const name = item.name;
  const checkboxId = useId();
  // A blank quick-add price means "not priced yet", not free.
  const unpriced = item.unitPrice === 0;
  // Dropped once the entrance ends, so a reorder (React moves the node) doesn't replay it.
  const [entering, setEntering] = useState(enterDelay !== undefined);

  const actions: RowAction[] = [
    {
      key: "up",
      label: t("moveUp", { name }),
      icon: ChevronUp,
      onClick: () => onMove(item, "up"),
      disabled: isFirst || reorderPending,
    },
    {
      key: "down",
      label: t("moveDown", { name }),
      icon: ChevronDown,
      onClick: () => onMove(item, "down"),
      disabled: isLast || reorderPending,
    },
    { key: "edit", label: `${tc("edit")} ${name}`, icon: Pencil, onClick: () => onEdit(item) },
    {
      key: "delete",
      label: `${tc("delete")} ${name}`,
      icon: Trash2,
      onClick: () => onDelete(item),
      className: "text-destructive",
    },
  ];

  return (
    <li
      className={cn(
        "group flex flex-col gap-2 px-4 py-3 transition-colors duration-300 hover:bg-muted/40 sm:flex-row sm:items-center sm:gap-3",
        item.bought && "bg-emerald-500/[0.04]",
        entering && "animate-fade-up",
      )}
      style={entering ? { animationDelay: `${enterDelay}ms` } : undefined}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) setEntering(false);
      }}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {/* The padding makes a 44px target around the 20px box on touch; the
            negative margin keeps the row's layout as if it weren't there. */}
        <label
          htmlFor={checkboxId}
          className="-m-3 flex shrink-0 cursor-pointer p-3 pointer-fine:-m-1.5 pointer-fine:p-1.5"
        >
          <Checkbox
            id={checkboxId}
            checked={item.bought}
            onChange={() => onToggleBought(item)}
            aria-label={item.bought ? t("markNotBought", { name }) : t("markBought", { name })}
            className={cn(
              "mt-0.5 h-5 w-5 cursor-pointer accent-emerald-600",
              item.bought && "animate-pop",
            )}
          />
        </label>
        <div
          className={cn(
            "min-w-0 flex-1 transition-opacity duration-300",
            item.bought && "opacity-60",
          )}
        >
          <div className="flex items-center gap-1.5">
            {/* The name is the checkbox's label too: tapping it ticks the item. */}
            <label
              htmlFor={checkboxId}
              className={cn(
                "cursor-pointer truncate font-medium",
                item.bought && "text-muted-foreground line-through",
              )}
            >
              {name}
            </label>
            {item.link && (
              <a
                href={item.link}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("openLink", { name })}
                title={item.link}
                className="shrink-0 rounded p-0.5 text-muted-foreground transition-colors hover:text-primary"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
          {(item.store || item.notes) && (
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
              {item.store && (
                <span className="flex items-center gap-1">
                  <Store className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {item.store}
                </span>
              )}
              {item.notes && <span className="line-clamp-1">{item.notes}</span>}
            </div>
          )}
        </div>
        <div
          className={cn(
            "shrink-0 text-right transition-opacity duration-300",
            item.bought && "opacity-60",
          )}
        >
          {unpriced ? (
            <p className="text-sm text-muted-foreground">{t("noPrice")}</p>
          ) : (
            <p
              className={cn(
                "text-sm font-semibold tabular-nums",
                item.bought ? "text-muted-foreground line-through" : "text-foreground",
              )}
            >
              {formatCurrency(lineTotal(item))}
            </p>
          )}
          {item.quantity > 1 && (
            <p className="text-xs tabular-nums text-muted-foreground">
              {unpriced
                ? `${t("quickAddQuantity")} ${item.quantity}`
                : t("lineTotalOf", {
                    quantity: item.quantity,
                    unit: formatCurrency(item.unitPrice),
                  })}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-1 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
        {actions.map(({ key, label, icon: ActionIcon, onClick, disabled, className }) => (
          <Button
            key={key}
            variant="ghost"
            size="icon"
            className={cn("h-9 w-9 sm:h-8 sm:w-8", className)}
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
          >
            <ActionIcon className="h-4 w-4" />
          </Button>
        ))}
      </div>
    </li>
  );
}
