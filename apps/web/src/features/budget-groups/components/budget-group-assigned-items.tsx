"use client";

import { useTranslations } from "next-intl";
import type { BudgetGroup } from "@arcula/shared-types";
import { assignedIdsFor } from "@arcula/shared-utils";
import { IconPencil as Pencil, IconPlus as Plus } from "@tabler/icons-react";
import { budgetSourceOf } from "../lib/budget-sources";
import { BUDGET_SOURCE, type AssignableItem } from "./budget-group-source";
import { Badge } from "@/components/ui/badge";

/**
 * The categories, positions or goals a budget tracks, as chips, ending in an
 * "Edit" chip; with none, a button to choose them. Both open the assign dialog.
 */
export function BudgetGroupAssignedItems({
  group,
  items,
  onAssign,
}: {
  group: BudgetGroup;
  items: AssignableItem[];
  onAssign: () => void;
}) {
  const t = useTranslations("budgetGroups");
  const tc = useTranslations("common");
  const source = BUDGET_SOURCE[budgetSourceOf(group)];
  const ids = assignedIdsFor(group);
  const assigned = ids.flatMap((id) => {
    const item = items.find((i) => i.id === id);
    return item ? [item] : [];
  });

  // "None chosen" only when the budget truly has none: while the items load,
  // its ids name nothing yet, and only the "Edit" chip shows.
  if (ids.length === 0) {
    return (
      <button
        type="button"
        onClick={onAssign}
        className="flex min-h-11 w-full items-center gap-2 rounded-md border border-dashed px-3 py-2 text-left text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9"
      >
        <Plus aria-hidden className="h-3.5 w-3.5 shrink-0" />
        <span>
          {t(source.emptyLabelKey)} ·{" "}
          <span className="font-medium">{t(source.assignLabelKey)}</span>
        </span>
      </button>
    );
  }

  return (
    <ul className="flex flex-wrap items-center gap-1">
      {assigned.map((item) => (
        <li key={item.id}>
          <Badge variant="secondary" className="text-xs font-normal">
            {item.name}
          </Badge>
        </li>
      ))}
      <li>
        <button
          type="button"
          onClick={onAssign}
          // The visible "Edit" starts the name, so voice control still finds it.
          aria-label={`${tc("edit")}: ${t(source.assignLabelKey)}`}
          className="inline-flex min-h-7 items-center gap-1 rounded-full border border-dashed px-2.5 py-0.5 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Pencil aria-hidden className="h-3 w-3" />
          {tc("edit")}
        </button>
      </li>
    </ul>
  );
}
