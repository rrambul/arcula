"use client";

import { useTranslations } from "next-intl";
import { IconList as ListIcon, IconTable as TableView, type Icon } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import type { TransactionListView } from "../use-transaction-list-view";

export type TransactionView = TransactionListView;

const VIEW_OPTIONS: { view: TransactionView; icon: Icon; labelKey: string }[] = [
  { view: "grouped", icon: ListIcon, labelKey: "viewGrouped" },
  { view: "table", icon: TableView, labelKey: "viewTable" },
];

/**
 * Segmented control switching the list between category groups and a flat
 * table. Hidden on phones: the table needs more width than a phone has, so
 * there the page always shows the groups.
 */
export function TransactionViewToggle({
  value,
  onChange,
}: {
  value: TransactionView;
  onChange: (view: TransactionView) => void;
}) {
  const t = useTranslations("transactions");

  return (
    <div
      role="group"
      aria-label={t("viewLabel")}
      className="hidden h-9 shrink-0 items-center rounded-md border p-0.5 sm:inline-flex"
    >
      {VIEW_OPTIONS.map(({ view, icon: ViewIcon, labelKey }) => (
        <button
          key={view}
          type="button"
          aria-pressed={value === view}
          className={cn(
            "inline-flex h-full items-center gap-1.5 rounded-sm px-2.5 text-xs font-medium transition-colors",
            value === view
              ? "bg-muted text-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
          onClick={() => onChange(view)}
        >
          <ViewIcon aria-hidden className="h-4 w-4" />
          <span>{t(labelKey)}</span>
        </button>
      ))}
    </div>
  );
}
