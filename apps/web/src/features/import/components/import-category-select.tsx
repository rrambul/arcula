"use client";

import { useTranslations } from "next-intl";
import type { Category } from "@arcula/shared-types";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { categorySelectId, type EditableRow } from "../lib/import-wizard";

/**
 * A row's category. An included row with none is marked invalid in words, not
 * only in red; once it has one, rows like it (same title and type) get a
 * one-click "apply to N matching rows".
 */
export function ImportCategorySelect({
  row,
  options,
  similarCount,
  onCategoryChange,
  onApplyToSimilar,
  className,
}: {
  row: EditableRow;
  /** The categories of the row's type. */
  options: Category[];
  /** How many other included rows "apply to similar" would change. */
  similarCount: number;
  onCategoryChange: (id: string, categoryId: string) => void;
  onApplyToSimilar: (id: string) => void;
  className?: string;
}) {
  const t = useTranslations("import");
  const id = categorySelectId(row.id);
  const missing = row.include && !row.categoryId;
  return (
    <div className={cn("space-y-1", className)}>
      <Select
        id={id}
        aria-label={t("categoryFor", { title: row.title })}
        aria-invalid={missing || undefined}
        aria-describedby={missing ? `${id}-missing` : undefined}
        value={row.categoryId}
        onChange={(e) => onCategoryChange(row.id, e.target.value)}
        className={cn("h-9 w-full", missing && "border-destructive")}
      >
        <option value="">{t("selectCategory")}</option>
        {options.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
      {missing && (
        <p id={`${id}-missing`} className="text-xs font-medium text-red-700 dark:text-red-400">
          {t("noCategory")}
        </p>
      )}
      {row.include && similarCount > 0 && (
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto min-h-8 px-0 text-xs"
          onClick={() => onApplyToSimilar(row.id)}
        >
          {t("applyToSimilar", { count: similarCount })}
        </Button>
      )}
    </div>
  );
}
