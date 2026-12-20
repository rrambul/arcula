"use client";

import { useLocale, useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/empty-state";
import { formatMonthInline } from "@/lib/month-label";
import { IconTrendingUp as TrendingUp } from "@tabler/icons-react";

/**
 * Empty state for a list tab that has no positions. The planned tab names
 * the month it shows and offers to plan one in it.
 */
export function InvestmentEmptyState({
  tab,
  month,
  onCreateClick,
  onCreatePlannedClick,
}: {
  tab: string;
  month: string;
  onCreateClick: () => void;
  onCreatePlannedClick: () => void;
}) {
  const t = useTranslations("investments");
  const locale = useLocale();

  if (tab === "planned") {
    return (
      <EmptyState
        icon={TrendingUp}
        title={t("noPlannedIn", { month: formatMonthInline(month, locale) })}
        actionLabel={t("addPlanned")}
        onAction={onCreatePlannedClick}
      />
    );
  }

  return (
    <EmptyState
      icon={TrendingUp}
      title={t(tab === "active" ? "noActive" : "noInvestments")}
      actionLabel={t("addInvestment")}
      onAction={onCreateClick}
    />
  );
}
