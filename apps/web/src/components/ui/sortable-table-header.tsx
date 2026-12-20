"use client";

import { cn } from "@/lib/utils";
import { SortHeaderButton, ariaSort, type SortDirection } from "./sort-header-button";

export type { SortDirection } from "./sort-header-button";

/**
 * Column header that sorts its table. Clicking the already-active column flips
 * the direction; `aria-sort` on the cell tells assistive tech which column the
 * rows are ordered by.
 */
export function SortableTableHeader({
  label,
  align = "left",
  active,
  direction,
  sortLabel,
  onClick,
  className,
}: {
  label: string;
  align?: "left" | "right" | "center";
  active: boolean;
  direction: SortDirection;
  /** Accessible description of the action, e.g. "Sort by Amount". */
  sortLabel: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <th
      scope="col"
      aria-sort={ariaSort(active, direction)}
      className={cn(
        "px-3 py-2 font-medium",
        align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left",
        className,
      )}
    >
      <SortHeaderButton
        label={label}
        align={align}
        active={active}
        direction={direction}
        sortLabel={sortLabel}
        onClick={onClick}
      />
    </th>
  );
}
