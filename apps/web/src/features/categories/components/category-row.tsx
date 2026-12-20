"use client";

import { useTranslations } from "next-intl";
import type { Category } from "@arcula/shared-types";
import { isSystemCategory, resolveCategoryIcon } from "@arcula/shared-utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { IconPencil as Pencil, IconTrash as Trash2 } from "@tabler/icons-react";

/**
 * One category: its icon, name, the budget it feeds (an expense category with
 * none says so), an "Automatic" badge on the ones the app made for investments
 * and goal deposits, then edit and delete.
 */
export function CategoryRow({
  category,
  budgetName,
  showBudget,
  onEdit,
  onDelete,
}: {
  category: Category;
  /** The budget this category feeds, or null. */
  budgetName: string | null;
  /** Expense categories show their budget; income ones never have one. */
  showBudget: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("categories");
  const tc = useTranslations("common");
  const icon = resolveCategoryIcon(category.icon);
  const system = isSystemCategory(category);
  // An automatic category's money is counted by the investment and goal
  // budgets, so "No budget" would be wrong on it. Nor is it right for one that
  // has a budget whose name is not known yet (budgets loading or failed).
  const budgetChip =
    showBudget && !system && (budgetName !== null || category.budgetGroupId == null);

  return (
    <li className="flex items-center justify-between gap-2 rounded-md border px-3 py-2">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span
          aria-hidden
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-base leading-none"
          style={{ backgroundColor: category.color ? `${category.color}1f` : undefined }}
        >
          {icon
            ? icon
            : category.color && (
                <span
                  className="inline-block h-3 w-3 rounded-full"
                  style={{ backgroundColor: category.color }}
                />
              )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{category.name}</p>
          {(budgetChip || system) && (
            <div className="mt-0.5 flex flex-wrap items-center gap-1">
              {budgetChip && (
                <Badge
                  variant="secondary"
                  className="max-w-full truncate text-xs font-normal"
                  title={budgetName ? t("budgetChipLabel", { name: budgetName }) : undefined}
                >
                  {/* The badge is a flex box: the ellipsis needs a block of its own. */}
                  <span className="truncate">{budgetName ?? t("noBudget")}</span>
                </Badge>
              )}
              {system && (
                <Badge
                  variant="outline"
                  className="text-xs font-normal text-muted-foreground"
                  title={t("systemHint")}
                >
                  {t("systemBadge")}
                </Badge>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="flex shrink-0 gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="h-11 w-11 sm:h-8 sm:w-8"
          aria-label={`${tc("edit")}: ${category.name}`}
          onClick={onEdit}
        >
          <Pencil aria-hidden className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-11 w-11 text-muted-foreground hover:text-destructive focus-visible:text-destructive sm:h-8 sm:w-8"
          aria-label={`${tc("delete")}: ${category.name}`}
          onClick={onDelete}
        >
          <Trash2 aria-hidden className="h-3.5 w-3.5" />
        </Button>
      </div>
    </li>
  );
}
