"use client";

import {
  IconChevronDown as CaretDown,
  IconSelector as CaretUpDown,
  IconChevronUp as CaretUp,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";

export type SortDirection = "asc" | "desc";

/** The button inside a sortable column header; see SortableTableHeader. */
export function SortHeaderButton({
  label,
  align = "left",
  active,
  direction,
  sortLabel,
  onClick,
}: {
  label: string;
  align?: "left" | "right" | "center";
  active: boolean;
  direction: SortDirection;
  /** Accessible description of the action, e.g. "Sort by Amount". */
  sortLabel: string;
  onClick: () => void;
}) {
  const Icon = !active ? CaretUpDown : direction === "asc" ? CaretUp : CaretDown;
  return (
    <button
      type="button"
      title={sortLabel}
      onClick={onClick}
      className={cn(
        // At least 24px tall: the text alone made a 16px target.
        "inline-flex min-h-6 items-center gap-1 rounded transition-colors hover:text-foreground",
        align === "right" && "flex-row-reverse",
        active && "text-foreground",
      )}
    >
      <span className="whitespace-nowrap">{label}</span>
      <Icon aria-hidden className={cn("h-3 w-3 shrink-0", !active && "opacity-40")} />
      <span className="sr-only">{sortLabel}</span>
    </button>
  );
}

/** `aria-sort` for a header cell sorted by `active` in `direction`. */
export function ariaSort(active: boolean, direction: SortDirection) {
  return active ? (direction === "asc" ? "ascending" : "descending") : "none";
}
