"use client";

import type { AssignableItem } from "./budget-group-source";
import { Checkbox } from "@/components/ui/checkbox";

/** One checkable item in the assign dialog, with the budget it is in now as a caption. */
export function BudgetGroupAssignOption({
  item,
  caption,
  checked,
  onToggle,
}: {
  item: AssignableItem;
  /** "in Lifestyle": the other budget that holds the item. */
  caption?: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 hover:bg-accent sm:min-h-9">
      <Checkbox checked={checked} onChange={onToggle} />
      {item.color && (
        <span
          aria-hidden
          className="h-3 w-3 shrink-0 rounded-full"
          style={{ backgroundColor: item.color }}
        />
      )}
      <span className="min-w-0 flex-1 text-sm">
        {item.name}
        {caption && <span className="block text-xs text-muted-foreground">{caption}</span>}
      </span>
    </label>
  );
}
