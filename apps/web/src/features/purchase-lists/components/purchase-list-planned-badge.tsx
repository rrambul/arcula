"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  IconCalendarEvent as CalendarEvent,
  IconChevronRight as ChevronRight,
} from "@tabler/icons-react";
import { formatMonthLabel } from "@/lib/month-label";

/**
 * "Planned · Mar 2027", linking to the wishlist where the list's entry lives and
 * moves. The chevron and the underline on hover say it is a link, not a tag.
 */
export function PurchaseListPlannedBadge({ month }: { month: string }) {
  const t = useTranslations("purchaseLists");
  const locale = useLocale();
  return (
    <Link
      href="/purchase-wishlist"
      title={t("plannedBadgeHint")}
      className="group/badge inline-flex min-h-8 items-center gap-1 whitespace-nowrap rounded-full bg-primary/10 py-1 pl-2.5 pr-2 text-xs font-medium text-primary underline-offset-2 transition-colors hover:bg-primary/20 hover:underline"
    >
      <CalendarEvent className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {t("plannedBadge", { month: formatMonthLabel(month, locale, "short") })}
      <ChevronRight
        className="h-3.5 w-3.5 shrink-0 transition-transform group-hover/badge:translate-x-0.5"
        aria-hidden="true"
      />
    </Link>
  );
}
