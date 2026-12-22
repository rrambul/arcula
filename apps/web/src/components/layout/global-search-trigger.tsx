"use client";

import { useTranslations } from "next-intl";
import { IconSearch as Search } from "@tabler/icons-react";
import { useUiStore } from "@/lib/stores/ui-store";

/** The sidebar's search field: opens the one search dialog the layout mounts. */
export function GlobalSearchTrigger() {
  const t = useTranslations("nav");
  const openSearch = useUiStore((s) => s.setSearchOpen);

  return (
    <button
      type="button"
      onClick={() => openSearch(true)}
      className="flex w-full items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm text-muted-foreground hover:bg-accent"
      aria-label={t("search")}
    >
      <Search className="h-4 w-4 shrink-0" />
      <span className="flex-1 text-left">{t("search")}</span>
      <kbd className="hidden rounded border border-border px-1 text-xs sm:inline">⌘K</kbd>
    </button>
  );
}
