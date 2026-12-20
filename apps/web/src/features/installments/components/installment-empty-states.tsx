"use client";

import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/empty-state";
import {
  IconFilter as Funnel,
  IconSearch as Search,
  IconReceipt as Receipt,
} from "@tabler/icons-react";

/** The search box, the 2x+ toggle and "only overdue", which narrow every view the same way. */
export interface InstallmentFilters {
  /** Trimmed search term; empty when not searching. */
  term: string;
  multiOnly: boolean;
  /** Only the purchases with a late parcela (the overdue alert's "Show"). */
  overdueOnly: boolean;
  /** Whether any narrowing is on. */
  active: boolean;
  /** Drops every narrowing at once. */
  clear: () => void;
}

/**
 * A search or a 2x+ toggle that matched nothing isn't an empty account, so every
 * view says so the same way — offering "new purchase" here would answer a
 * question nobody asked, and "no active purchases" would be a lie about the
 * account. Clearing always drops every narrowing, so the label says "filters"
 * whenever more than one is on.
 */
export function NoMatches({ filters }: { filters: InstallmentFilters }) {
  const t = useTranslations("installments");
  const { term, multiOnly, overdueOnly, clear } = filters;
  const searching = term !== "";
  const narrowings = [searching, multiOnly, overdueOnly].filter(Boolean).length;
  return (
    <EmptyState
      icon={searching ? Search : Funnel}
      title={
        searching
          ? t("noSearchResults", { term })
          : multiOnly
            ? t("noMultiInstallments")
            : t("noOverdueMatches")
      }
      actionLabel={
        narrowings > 1 ? t("clearFilters") : searching ? t("clearSearch") : t("showAllInstallments")
      }
      onAction={clear}
    />
  );
}

const TAB_EMPTY_KEYS: Record<string, string> = {
  active: "noActive",
  completed: "noCompleted",
  all: "noInstallments",
};

/** Empty state for the cards and table views, per tab. */
export function InstallmentEmptyState({
  tab,
  filters,
  onCreateClick,
}: {
  tab: string;
  filters: InstallmentFilters;
  onCreateClick: () => void;
}) {
  const t = useTranslations("installments");

  if (filters.active) return <NoMatches filters={filters} />;

  const title = t(TAB_EMPTY_KEYS[tab] ?? "noInstallments");

  // Nothing to create from the completed tab: completion is earned, not added.
  if (tab === "completed") {
    return <EmptyState icon={Receipt} title={title} />;
  }

  return (
    <EmptyState
      icon={Receipt}
      title={title}
      actionLabel={t("newInstallment")}
      onAction={onCreateClick}
    />
  );
}
