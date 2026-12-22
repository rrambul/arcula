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

/** One statement row in the desktop review table. */
export function ImportReviewTableRow({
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
    <tr className="border-t border-border align-top">
      <td className="p-2 pt-3">
        <Checkbox
          aria-label={t("includeRow", { title: row.title })}
          checked={row.include}
          onChange={(e) => handlers.onToggle(row.id, e.target.checked)}
        />
      </td>
      <td className="whitespace-nowrap p-2 pt-2.5 tabular-nums text-muted-foreground">
        {dateLabel}
      </td>
      <td className="p-2 pt-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={cn("font-medium", !row.include && "text-muted-foreground line-through")}>
            {row.title}
          </span>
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
        {row.installment && (
          <label className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Checkbox
              checked={row.expand}
              onChange={(e) => handlers.onExpandChange(row.id, e.target.checked)}
            />
            {t("expandInstallment")}
          </label>
        )}
      </td>
      <td
        className={cn(
          "whitespace-nowrap p-2 pt-2.5 text-right font-medium tabular-nums",
          reviewAmountClass(row),
        )}
      >
        {row.type === TransactionType.EXPENSE ? MINUS_SIGN : "+"}
        {formatCurrency(row.amount)}
      </td>
      <td className="p-2">
        <ImportTypeSelect
          row={row}
          onTypeChange={handlers.onTypeChange}
          className="min-w-[7.5rem]"
        />
      </td>
      <td className="p-2">
        <ImportCategorySelect
          row={row}
          options={options}
          similarCount={similarCount}
          onCategoryChange={handlers.onCategoryChange}
          onApplyToSimilar={handlers.onApplyToSimilar}
          className="min-w-[11rem]"
        />
      </td>
    </tr>
  );
}
