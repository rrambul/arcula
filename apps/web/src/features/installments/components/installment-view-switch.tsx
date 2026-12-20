"use client";

import { useTranslations } from "next-intl";
import {
  IconCalendar as Calendar,
  IconLayoutCards as DetailsView,
  IconLayoutDashboard as TimelineView,
  IconTable as TableView,
  type Icon,
} from "@tabler/icons-react";
import type { ViewMode } from "../use-installment-view";
import { cn } from "@/lib/utils";

const VIEW_OPTIONS: { mode: ViewMode; icon: Icon; labelKey: string }[] = [
  { mode: "table", icon: TableView, labelKey: "tableView" },
  { mode: "cards", icon: DetailsView, labelKey: "detailsView" },
  { mode: "grid", icon: TimelineView, labelKey: "gridView" },
  { mode: "month", icon: Calendar, labelKey: "byMonth" },
];

/**
 * The four ways to look at the purchases, as a segmented control: the chosen
 * one is pressed (for assistive tech too) and tinted, never the solid fill of
 * the page's "new purchase" button. Icons only on a phone.
 */
export function InstallmentViewSwitch({
  value,
  onChange,
}: {
  value: ViewMode;
  onChange: (mode: ViewMode) => void;
}) {
  const t = useTranslations("installments");
  return (
    <div
      role="group"
      aria-label={t("viewLabel")}
      data-tour="installments-view"
      className="inline-flex h-10 shrink-0 items-center gap-0.5 rounded-md border p-0.5"
    >
      {VIEW_OPTIONS.map(({ mode, icon: ViewIcon, labelKey }) => {
        const selected = value === mode;
        return (
          <button
            key={mode}
            type="button"
            aria-pressed={selected}
            aria-label={t(labelKey)}
            title={t(labelKey)}
            onClick={() => onChange(mode)}
            className={cn(
              "inline-flex h-full min-w-10 items-center justify-center gap-1.5 rounded-sm px-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <ViewIcon aria-hidden className="h-4 w-4" />
            <span className="hidden lg:inline">{t(labelKey)}</span>
          </button>
        );
      })}
    </div>
  );
}
