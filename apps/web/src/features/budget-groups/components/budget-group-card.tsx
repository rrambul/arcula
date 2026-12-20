"use client";

import { useTranslations } from "next-intl";
import type { BudgetGroup } from "@arcula/shared-types";
import { budgetSourceOf } from "../lib/budget-sources";
import { budgetCardId } from "../lib/budget-card-id";
import { BUDGET_SOURCE, type AssignableItem } from "./budget-group-source";
import { BudgetGroupProgress } from "./budget-group-progress";
import { BudgetGroupAssignedItems } from "./budget-group-assigned-items";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { IconPencil as Pencil, IconTrash as Trash2 } from "@tabler/icons-react";

// 44px on phones, where a fingertip needs it; the desktop row stays compact.
const ICON_BUTTON_CLASS = "h-11 w-11 sm:h-8 sm:w-8";

export function BudgetGroupCard({
  group,
  target,
  actual,
  loading,
  override,
  month,
  items,
  onAssign,
  onEdit,
  onDelete,
  onEditMonth,
}: {
  group: BudgetGroup;
  /** The month's effective target. */
  target: number;
  /** What was spent (or saved/invested) in the month; null while unknown. */
  actual: number | null;
  /** The month's summary is still loading. */
  loading: boolean;
  /** This month's override amount; undefined when the budget uses its default. */
  override: number | undefined;
  /** The month on screen, YYYY-MM. */
  month: string;
  /** The items this budget's source can assign, to name its assigned ids. */
  items: AssignableItem[];
  onAssign: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onEditMonth: () => void;
}) {
  const t = useTranslations("budgetGroups");
  const tc = useTranslations("common");
  const source = BUDGET_SOURCE[budgetSourceOf(group)];
  const SourceIcon = source.icon;
  const assignLabel = t(source.assignLabelKey);

  return (
    <Card id={budgetCardId(group.id)} className="scroll-mt-28">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-base text-primary"
              style={
                group.color
                  ? { backgroundColor: `${group.color}1f`, color: group.color }
                  : undefined
              }
            >
              {group.icon ? group.icon : <SourceIcon className="h-4 w-4" />}
            </span>
            <CardTitle
              as="h2"
              className="line-clamp-2 min-w-0 text-base leading-snug"
              title={group.name}
            >
              {group.name}
            </CardTitle>
          </div>
          <div className="-mr-2 -mt-1 flex shrink-0 sm:mr-0 sm:mt-0 sm:gap-1">
            <TooltipProvider delayDuration={300}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={ICON_BUTTON_CLASS}
                    aria-label={assignLabel}
                    onClick={onAssign}
                  >
                    <SourceIcon aria-hidden className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{assignLabel}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <Button
              variant="ghost"
              size="icon"
              className={ICON_BUTTON_CLASS}
              aria-label={tc("edit")}
              onClick={onEdit}
            >
              <Pencil aria-hidden className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className={`${ICON_BUTTON_CLASS} text-muted-foreground hover:text-destructive focus-visible:text-destructive`}
              aria-label={tc("delete")}
              onClick={onDelete}
            >
              <Trash2 aria-hidden className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <BudgetGroupProgress
          group={group}
          target={target}
          actual={actual}
          loading={loading}
          override={override}
          month={month}
          onEditMonth={onEditMonth}
        />
        <BudgetGroupAssignedItems group={group} items={items} onAssign={onAssign} />
      </CardContent>
    </Card>
  );
}
