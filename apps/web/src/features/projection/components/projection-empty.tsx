"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { IconChartLine as ChartLine } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

/**
 * No income and no expenses ahead: a projection of zeros (with a green
 * "surplus" of R$ 0,00) says nothing, so the page asks for what it needs.
 */
export function ProjectionEmpty() {
  const t = useTranslations("projection");
  return (
    <EmptyState icon={ChartLine} title={t("emptyTitle")} description={t("emptyDescription")}>
      <Button asChild variant="outline" size="sm">
        <Link href="/funds">{t("emptyGoals")}</Link>
      </Button>
      <Button asChild variant="outline" size="sm">
        <Link href="/transactions">{t("emptyBills")}</Link>
      </Button>
      <Button asChild size="sm">
        <Link href="/transactions?type=income">{t("emptyIncome")}</Link>
      </Button>
    </EmptyState>
  );
}
