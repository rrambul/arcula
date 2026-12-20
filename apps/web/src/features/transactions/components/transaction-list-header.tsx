"use client";

import type { ComponentProps } from "react";
import { useTranslations } from "next-intl";
import { MonthSelector } from "@/components/ui/month-selector";
import { PageHeader } from "@/components/ui/page-header";
import { StickyPageBar } from "@/components/ui/sticky-page-bar";
import { TransactionHeaderActions } from "./transaction-header-actions";

/**
 * The page's sticky header, as on the dashboard: title, month selector, the
 * "More actions" menu and the add button on one row. On phones the
 * description is hidden so the stuck bar stays short.
 */
export function TransactionListHeader(props: ComponentProps<typeof TransactionHeaderActions>) {
  const t = useTranslations("transactions");
  return (
    <StickyPageBar>
      <PageHeader
        title={t("title")}
        description={t("description")}
        guide="transactions"
        className="flex-row flex-wrap items-center justify-between gap-x-4 gap-y-2"
        descriptionClassName="hidden sm:block"
      >
        <MonthSelector />
        <TransactionHeaderActions {...props} />
      </PageHeader>
    </StickyPageBar>
  );
}
