"use client";

import { useTranslations } from "next-intl";
import type { Category } from "@arcula/shared-types";
import { TransactionType } from "@arcula/shared-types";
import { formatCurrency, MINUS_SIGN } from "@arcula/shared-utils";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { reviewAmountClass, type EditableRow, type ImportRowHandlers } from "../lib/import-rows";
import { ImportTypeSelect } from "./import-type-select";
import { ImportCategorySelect } from "./import-category-select";

/**
 * One statement row on a phone, where the table's six columns do not fit:
 * what it is and how much on top, then its date and flags, then full-width
 * type and category.
 */
export function ImportReviewCard({
  row,
  options,
  dateLabel,
  similarCount,
  handlers,
}: {
  row: EditableRow;
  options: Category[];
  dateLabel: string;
  similarCount: number;
  handlers: ImportRowHandlers;
}) {
  const t = useTranslations("import");
  return (
    <li className="space-y-3 rounded-lg border border-border bg-card p-3">
      <div className="flex items-start gap-3">
        <Checkbox
          aria-label={t("includeRow", { title: row.title })}
          checked={row.include}
          onChange={(e) => handlers.onToggle(row.id, e.target.checked)}
          className="mt-0.5 size-5"
        />
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "break-words font-medium",
              !row.include && "text-muted-foreground line-through",
            )}
          >
            {row.title}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span className="tabular-nums">{dateLabel}</span>
            {row.installment && (
              <Badge variant="secondary">
                {t("installmentBadge", {
                  number: row.installment.number,
                  total: row.installment.total,
                })}
              </Badge>
            )}
            {row.duplicate && <Badge variant="outline">{t("duplicate")}</Badge>}
          </div>
        </div>
        <span
          className={cn("whitespace-nowrap font-semibold tabular-nums", reviewAmountClass(row))}
        >
          {row.type === TransactionType.EXPENSE ? MINUS_SIGN : "+"}
          {formatCurrency(row.amount)}
        </span>
      </div>
      {row.installment && (
        <label className="flex min-h-8 items-center gap-2 text-sm text-muted-foreground">
          <Checkbox
            checked={row.expand}
            onChange={(e) => handlers.onExpandChange(row.id, e.target.checked)}
            className="size-5"
          />
          {t("expandInstallment")}
        </label>
      )}
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-start gap-2">
        <ImportTypeSelect row={row} onTypeChange={handlers.onTypeChange} className="w-full" />
        <ImportCategorySelect
          row={row}
          options={options}
          similarCount={similarCount}
          onCategoryChange={handlers.onCategoryChange}
          onApplyToSimilar={handlers.onApplyToSimilar}
        />
      </div>
    </li>
  );
}
