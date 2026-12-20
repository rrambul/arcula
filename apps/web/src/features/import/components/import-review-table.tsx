"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Category } from "@arcula/shared-types";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  reviewDateLabel,
  rowsSpanYears,
  similarRowIds,
  type EditableRow,
  type ImportRowHandlers,
} from "../lib/import-wizard";
import { ImportIncludeAll } from "./import-include-all";
import { ImportReviewTableRow } from "./import-review-table-row";
import { ImportReviewCard } from "./import-review-card";

export type { EditableRow } from "../lib/import-wizard";

/** Below `md` the six columns do not fit, so each row becomes a card. */
const TABLE_MIN_WIDTH = 768;

interface ImportReviewTableProps extends ImportRowHandlers {
  rows: EditableRow[];
  categories: Category[];
  onToggleAll: (include: boolean) => void;
}

/**
 * The rows read from the statement, to include or leave out and to give a type
 * and category: a table on wide screens, a list of cards on a phone. Only one
 * is rendered, so each category select keeps a unique id to jump to.
 */
export function ImportReviewTable({
  rows,
  categories,
  onToggleAll,
  ...handlers
}: ImportReviewTableProps) {
  const t = useTranslations("import");
  const locale = useLocale();
  const isMobile = useIsMobile(TABLE_MIN_WIDTH);
  const withYear = rowsSpanYears(rows);

  const parts = rows.map((row) => ({
    row,
    options: categories.filter((c) => (c.type as string) === (row.type as string)),
    dateLabel: reviewDateLabel(row.date, locale, withYear),
    similarCount: similarRowIds(rows, row.id).length,
  }));

  if (isMobile) {
    return (
      <div className="space-y-2">
        <div className="px-1">
          <ImportIncludeAll rows={rows} onToggleAll={onToggleAll} showLabel />
        </div>
        <ul className="space-y-2">
          {parts.map((part) => (
            <ImportReviewCard key={part.row.id} {...part} handlers={handlers} />
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="w-10 p-2">
              <ImportIncludeAll rows={rows} onToggleAll={onToggleAll} />
            </th>
            <th scope="col" className="p-2">
              {t("date")}
            </th>
            <th scope="col" className="p-2">
              {t("description")}
            </th>
            <th scope="col" className="p-2 text-right">
              {t("amount")}
            </th>
            <th scope="col" className="p-2">
              {t("type")}
            </th>
            <th scope="col" className="p-2">
              {t("category")}
            </th>
          </tr>
        </thead>
        <tbody>
          {parts.map((part) => (
            <ImportReviewTableRow key={part.row.id} {...part} handlers={handlers} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
