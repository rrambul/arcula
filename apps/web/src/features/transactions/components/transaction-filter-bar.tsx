"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type {
  Category,
  CreditCard,
  TransactionStatus,
  TransactionType,
} from "@arcula/shared-types";
import {
  activeSelectCount,
  hasActiveFilters,
  statusesForType,
  type TransactionFilters,
} from "../lib/transactions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { pickOption } from "@/lib/pick-option";
import { cn } from "@/lib/utils";
import {
  IconAdjustmentsHorizontal as Adjustments,
  IconHistory as ClockCounterClockwise,
  IconSearch as Search,
  IconX as X,
} from "@tabler/icons-react";

/**
 * Search box plus the category, status and card selects. On a phone the
 * selects fold behind a "Filters (n)" button beside the search, and open two
 * to a row, so the list starts higher up the screen.
 */
export function TransactionFilterBar({
  filters,
  onChange,
  onClear,
  type,
  categories,
  cards,
  statusLabel,
  showHistory,
  onOpenHistory,
}: {
  filters: TransactionFilters;
  onChange: (patch: Partial<TransactionFilters>) => void;
  onClear: () => void;
  /** The active tab: only its categories and statuses are offered. */
  type: TransactionType;
  categories: Category[] | undefined;
  cards: CreditCard[] | undefined;
  statusLabel: Record<TransactionStatus, string>;
  showHistory: boolean;
  onOpenHistory: () => void;
}) {
  const t = useTranslations("transactions");
  const [open, setOpen] = useState(false);
  const selected = activeSelectCount(filters);

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="flex gap-2 sm:min-w-56 sm:flex-1">
        <div className="relative flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            placeholder={t("searchPlaceholder")}
            value={filters.search}
            onChange={(e) => onChange({ search: e.target.value })}
            className="pl-9"
            aria-label={t("searchPlaceholder")}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          className="h-10 shrink-0 px-3 sm:hidden"
          aria-expanded={open}
          aria-controls="transaction-filters"
          onClick={() => setOpen((o) => !o)}
        >
          <Adjustments aria-hidden className="mr-1.5 h-4 w-4" />
          {selected > 0 ? t("filtersCount", { count: selected }) : t("filters")}
        </Button>
      </div>
      <div
        id="transaction-filters"
        className={cn(
          open ? "grid" : "hidden",
          "grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center",
        )}
      >
        <Select
          value={filters.categoryId}
          onChange={(e) => onChange({ categoryId: e.target.value })}
          className="sm:w-44"
          aria-label={t("formCategory")}
        >
          <option value="ALL">{t("allCategories")}</option>
          {categories
            ?.filter((c) => (c.type as string) === (type as string))
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </Select>
        <Select
          value={filters.status}
          onChange={(e) => {
            const status = pickOption(["ALL", ...statusesForType(type)], e.target.value);
            if (status) onChange({ status });
          }}
          className="sm:w-40"
          aria-label={t("formStatus")}
        >
          <option value="ALL">{t("allStatuses")}</option>
          {statusesForType(type).map((status) => (
            <option key={status} value={status}>
              {statusLabel[status]}
            </option>
          ))}
        </Select>
        {cards && cards.length > 0 && (
          <Select
            value={filters.cardId}
            onChange={(e) => onChange({ cardId: e.target.value })}
            className="sm:w-40"
            aria-label={t("filterCard")}
          >
            <option value="ALL">{t("allCards")}</option>
            {cards.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        )}
        {showHistory && (
          <Button variant="outline" size="sm" className="h-10 sm:h-9" onClick={onOpenHistory}>
            <ClockCounterClockwise aria-hidden className="mr-1 h-4 w-4" />
            {t("categoryHistory.open")}
          </Button>
        )}
        {hasActiveFilters(filters) && (
          <Button variant="ghost" size="sm" className="h-10 sm:h-9" onClick={onClear}>
            <X aria-hidden className="mr-1 h-4 w-4" />
            {t("clearFilters")}
          </Button>
        )}
      </div>
    </div>
  );
}
