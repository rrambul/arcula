"use client";

import { useTranslations } from "next-intl";
import { IconPlus as Plus } from "@tabler/icons-react";
import { MonthSelector } from "@/components/ui/month-selector";
import { PageHeader } from "@/components/ui/page-header";
import { StickyPageBar } from "@/components/ui/sticky-page-bar";
import { Button } from "@/components/ui/button";

/**
 * The budgets page's sticky header: the month selector rides along, since the
 * cards below are several screens tall on a phone. There the description is
 * hidden and "Add budget" keeps only its icon, so the stuck bar stays short.
 */
export function BudgetGroupHeader({ onAdd }: { onAdd: () => void }) {
  const t = useTranslations("budgetGroups");
  return (
    <StickyPageBar>
      <PageHeader
        title={t("title")}
        description={t("description")}
        hint={t("pageHint")}
        guide="budgets"
        className="flex-row flex-wrap items-center justify-between gap-x-4 gap-y-2"
        descriptionClassName="hidden sm:block"
      >
        <MonthSelector />
        <Button onClick={onAdd} size="sm" className="h-9 px-3">
          <Plus aria-hidden className="h-4 w-4 sm:mr-2" />
          <span className="sr-only sm:not-sr-only">{t("addBudgetGroup")}</span>
        </Button>
      </PageHeader>
    </StickyPageBar>
  );
}
