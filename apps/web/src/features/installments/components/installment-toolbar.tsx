"use client";

import { useTranslations } from "next-intl";
import { IconFilter as Funnel, IconSearch as Search } from "@tabler/icons-react";
import type { ViewMode } from "../use-installment-view";
import { InstallmentViewSwitch } from "./installment-view-switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/**
 * Search, the 2x+ toggle and the view switch on one row (search on a row of
 * its own on a phone). Search and the toggle narrow every view.
 */
export function InstallmentToolbar({
  search,
  onSearchChange,
  multiOnly,
  onToggleMultiOnly,
  multiCount,
  showMultiToggle,
  viewMode,
  onViewChange,
}: {
  search: string;
  onSearchChange: (search: string) => void;
  multiOnly: boolean;
  onToggleMultiOnly: () => void;
  /** Purchases split in two or more, for the toggle's label. */
  multiCount: number;
  /** With nothing to hide the toggle is just a button that does nothing, so
      it only appears once a 1x purchase exists to filter out. */
  showMultiToggle: boolean;
  viewMode: ViewMode;
  onViewChange: (mode: ViewMode) => void;
}) {
  const t = useTranslations("installments");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-0 basis-full sm:flex-1 sm:basis-auto">
        <Search
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          placeholder={t("searchPlaceholder")}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-9"
          aria-label={t("searchPlaceholder")}
        />
      </div>
      {showMultiToggle && (
        <Button
          variant="outline"
          size="sm"
          onClick={onToggleMultiOnly}
          aria-pressed={multiOnly}
          /* h-10 rather than the sm default, so it lines up with the search input. */
          className={
            multiOnly
              ? "h-10 shrink-0 border-primary/40 bg-primary/10 text-primary"
              : "h-10 shrink-0"
          }
        >
          <Funnel aria-hidden className="mr-1.5 h-3.5 w-3.5" />
          {t("multiOnlyFilter", { count: multiCount })}
        </Button>
      )}
      <div className="ml-auto">
        <InstallmentViewSwitch value={viewMode} onChange={onViewChange} />
      </div>
    </div>
  );
}
