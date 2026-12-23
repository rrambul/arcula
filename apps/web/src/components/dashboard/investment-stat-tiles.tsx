"use client";

import { useFormatter, useTranslations } from "next-intl";
import { IconPigMoney as PiggyBank, IconCalendarCheck as CalendarCheck } from "@tabler/icons-react";
import { formatCurrency } from "@arcula/shared-utils";
import { useCdiRateNote, type InvestmentSummary } from "@/features/investments";
import { StatTile, type StatTileProps } from "@/components/ui/stat-tile";
import { CARD_HOVER, TILE_TONES } from "./dashboard-styles";

/**
 * What is invested and what is planned, each with its 12-month CDI yield as the
 * footnote. Two tiles in one neutral tone: four tiles in four hues restated the
 * same two totals and the colours meant nothing. The full comparison lives on
 * the investments page. When the rate is not today's published one (the API's
 * built-in rate, or the last fetched rate served while the Banco Central is
 * unreachable), each hint says so.
 */
export function InvestmentStatTiles({ summary }: { summary: InvestmentSummary }) {
  const t = useTranslations("dashboard");
  const format = useFormatter();
  const rate = (r: number) =>
    format.number(r, { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const note = useCdiRateNote(summary.activeCdiYield);
  const rateNote = note ? ` ${note}` : "";

  const tiles: StatTileProps[] = [
    {
      icon: PiggyBank,
      tone: TILE_TONES.neutral,
      label: t("activeInvestments"),
      hint:
        t("hintActiveInvestments", { rate: rate(summary.activeCdiYield.annualRate) }) + rateNote,
      value: formatCurrency(summary.totalActive),
      sub: t("activeSub", {
        count: summary.activeCount,
        yield: formatCurrency(summary.activeCdiYield.projectedYield12m),
      }),
    },
    {
      icon: CalendarCheck,
      tone: TILE_TONES.neutral,
      label: t("plannedInvestments"),
      hint:
        t("hintPlannedInvestments", { rate: rate(summary.plannedCdiYield.annualRate) }) + rateNote,
      value: formatCurrency(summary.totalAllPlanned),
      sub: t("plannedSub", {
        count: summary.allPlannedCount,
        yield: formatCurrency(summary.plannedCdiYield.projectedYield12m),
      }),
    },
  ];

  return (
    <div className="motion-stagger grid gap-3 sm:grid-cols-2">
      {tiles.map((tile) => (
        <StatTile
          key={tile.label}
          {...tile}
          className={`min-w-0 ${CARD_HOVER}`}
          shrinkOnPhone
          tabularNums
        />
      ))}
    </div>
  );
}
