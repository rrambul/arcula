"use client";

import { useLocale, useTranslations } from "next-intl";
import { IconCalendarStats as CalendarStats } from "@tabler/icons-react";
import { SectionHeading } from "@/components/dashboard/section-heading";
import { LoadErrorAlert } from "@/components/ui/load-error-alert";
import { MonthSelector } from "@/components/ui/month-selector";
import { formatMonthInline } from "@/lib/month-label";
import { cn } from "@/lib/utils";
import type { InvestmentSummary } from "../api/use-investments";
import { InvestmentStats, InvestmentStatsSkeleton } from "./investment-stats";

/**
 * The part of the page the month selector scopes, with the selector in its
 * heading so it is clear what it changes. A failed summary never reads as a
 * month of zeros: it says so and offers a retry. While another month loads,
 * the last one stays on screen, dimmed.
 */
export function InvestmentMonthSection({
  month,
  summary,
  totalInvested,
  isLoading,
  error,
  isPlaceholderData,
  onRetry,
}: {
  month: string;
  summary: InvestmentSummary | undefined;
  totalInvested: number;
  isLoading: boolean;
  error: unknown;
  isPlaceholderData: boolean;
  onRetry: () => void;
}) {
  const t = useTranslations("investments");
  const locale = useLocale();

  let body;
  if (summary) {
    body = (
      <div
        aria-busy={isPlaceholderData}
        className={cn("transition-opacity duration-200", isPlaceholderData && "opacity-60")}
      >
        <InvestmentStats summary={summary} totalInvested={totalInvested} />
      </div>
    );
  } else if (error) {
    body = (
      <LoadErrorAlert
        message={t("summaryError", { month: formatMonthInline(month, locale) })}
        onRetry={onRetry}
        error={error}
      />
    );
  } else if (isLoading) {
    body = <InvestmentStatsSkeleton />;
  } else {
    body = null;
  }

  return (
    <section className="space-y-4">
      <SectionHeading icon={CalendarStats} title={t("sectionMonth")} action={<MonthSelector />} />
      {body}
    </section>
  );
}
