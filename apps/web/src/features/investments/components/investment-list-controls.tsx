"use client";

import { useTranslations } from "next-intl";
import { InvestmentType } from "@arcula/shared-types";
import type { SortKey } from "../lib/investments";
import { getTypeLabel } from "./investment-type";
import { Select } from "@/components/ui/select";
import { pickOption } from "@/lib/pick-option";
import {
  IconLayoutDashboard as CardsView,
  IconTable as TableView,
  type Icon,
} from "@tabler/icons-react";

export type InvestmentView = "cards" | "table";

const SORT_OPTIONS: { value: SortKey; labelKey: string }[] = [
  { value: "value", labelKey: "sortValue" },
  { value: "returnPct", labelKey: "sortReturnPct" },
  { value: "xirr", labelKey: "sortXirr" },
  { value: "name", labelKey: "sortName" },
];

const VIEW_OPTIONS: { view: InvestmentView; icon: Icon; labelKey: string }[] = [
  { view: "cards", icon: CardsView, labelKey: "viewCards" },
  { view: "table", icon: TableView, labelKey: "viewTable" },
];

/**
 * Type filter, sort order and cards/table toggle, shown beside the list tabs.
 * The table sorts by its column headers, so the sort select shows with the cards only.
 */
export function InvestmentListControls({
  availableTypes,
  typeFilter,
  onTypeFilterChange,
  sort,
  onSortChange,
  view,
  onViewChange,
}: {
  availableTypes: InvestmentType[];
  typeFilter: InvestmentType | "all";
  onTypeFilterChange: (type: InvestmentType | "all") => void;
  sort: SortKey;
  onSortChange: (sort: SortKey) => void;
  view: InvestmentView;
  onViewChange: (view: InvestmentView) => void;
}) {
  const t = useTranslations("investments");

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        aria-label={t("filterLabel")}
        className="h-9 w-auto"
        value={typeFilter}
        onChange={(e) => {
          const type = pickOption(["all", ...availableTypes], e.target.value);
          if (type) onTypeFilterChange(type);
        }}
      >
        <option value="all">{t("filterAllTypes")}</option>
        {availableTypes.map((tp) => (
          <option key={tp} value={tp}>
            {getTypeLabel(tp, t)}
          </option>
        ))}
      </Select>
      {view === "cards" && (
        <Select
          aria-label={t("sortLabel")}
          className="h-9 w-auto"
          value={sort}
          onChange={(e) => onSortChange(e.target.value as SortKey)}
        >
          {SORT_OPTIONS.map(({ value, labelKey }) => (
            <option key={value} value={value}>
              {t(labelKey)}
            </option>
          ))}
        </Select>
      )}
      <div
        role="group"
        aria-label={t("viewLabel")}
        className="inline-flex h-9 items-center rounded-md border p-0.5"
      >
        {VIEW_OPTIONS.map(({ view: option, icon: ViewIcon, labelKey }) => (
          <button
            key={option}
            type="button"
            aria-pressed={view === option}
            aria-label={t(labelKey)}
            className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs font-medium transition-colors ${view === option ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            onClick={() => onViewChange(option)}
          >
            <ViewIcon className="h-4 w-4" />
            <span className="hidden sm:inline">{t(labelKey)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
