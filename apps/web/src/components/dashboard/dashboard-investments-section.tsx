"use client";

import { useTranslations } from "next-intl";
import { IconPigMoney as PiggyBank } from "@tabler/icons-react";
import type { InvestmentSummary } from "@/features/investments/api/use-investments";
import { SectionHeading } from "./section-heading";
import { InvestmentRateCard } from "./investment-rate-card";
import { InvestmentStatTiles } from "./investment-stat-tiles";

interface Props {
  summary: InvestmentSummary;
  /** Share of the month's income invested; null when the trend does not cover the month. */
  rate: number | null;
  invested: number;
  income: number;
}

/** The dashboard's investments section: the month's investment rate and the portfolio tiles. */
export function DashboardInvestmentsSection({ summary, rate, invested, income }: Props) {
  const t = useTranslations("dashboard");
  return (
    <section className="space-y-4">
      <SectionHeading
        icon={PiggyBank}
        title={t("sectionInvestments")}
        description={t("sectionInvestmentsDesc")}
      />

      {rate != null && <InvestmentRateCard rate={rate} invested={invested} income={income} />}

      <InvestmentStatTiles summary={summary} />
    </section>
  );
}
