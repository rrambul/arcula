"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { IconChartBar as ChartBar } from "@tabler/icons-react";
import { useLocale, useTranslations } from "next-intl";
import { formatCompactCurrency, formatCurrency } from "@arcula/shared-utils";
import type { MonthTrendItem } from "@/features/transactions/api/use-summary";
import { formatMonthLabel, formatMonthTick } from "@/lib/month-label";
import { niceTicks } from "@/lib/nice-ticks";
import { useChartTheme, useIsMobile } from "./chart-utils";

interface Props {
  data: MonthTrendItem[];
}

const PLANNED_INVESTMENT_HATCH = "trend-planned-investment";

export function TrendBarChart({ data }: Props) {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const theme = useChartTheme();
  const isMobile = useIsMobile();

  if (!data.length) {
    return (
      <div className="flex h-64 flex-col items-center justify-center text-sm text-muted-foreground">
        <span className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-muted/60 text-muted-foreground/70">
          <ChartBar className="h-6 w-6" />
        </span>
        {t("noTrendData")}
      </div>
    );
  }

  // "dez", "jan 27": the year shows on the first tick and on January, so a run
  // of months that crosses a year still reads. The tooltip and the screen-reader
  // table get the full month.
  const formatted = data.map((item, i) => ({
    ...item,
    label: formatMonthTick(item.month, locale, i === 0),
    fullLabel: formatMonthLabel(item.month, locale),
  }));
  // Even steps (0, 2.5, 5, 7.5, 10 mil), not Recharts' own, which the compact
  // labels rounded to "0, 3, 5, 8, 10 mil".
  const ticks = niceTicks(
    0,
    Math.max(
      ...data.flatMap((item) => [
        item.totalIncome,
        item.totalExpenses,
        item.totalInvestments,
        item.plannedInvestments,
      ]),
    ),
    isMobile ? 3 : 5,
  );
  const labelFor = (label: unknown) =>
    formatted.find((item) => item.label === label)?.fullLabel ?? String(label);

  return (
    <figure role="img" aria-label={t("trendChartAria")}>
      <figcaption className="sr-only">
        <table>
          <caption>{t("trendChartCaption")}</caption>
          <thead>
            <tr>
              <th>{t("tableMonth")}</th>
              <th>{t("tableIncome")}</th>
              <th>{t("tableExpenses")}</th>
              <th>{t("tableInvestments")}</th>
              <th>{t("legendPlannedInvestments")}</th>
            </tr>
          </thead>
          <tbody>
            {formatted.map((item) => (
              <tr key={item.month}>
                <td>{item.fullLabel}</td>
                <td>{formatCurrency(item.totalIncome)}</td>
                <td>{formatCurrency(item.totalExpenses)}</td>
                <td>{formatCurrency(item.totalInvestments)}</td>
                <td>{formatCurrency(item.plannedInvestments)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figcaption>
      <ResponsiveContainer width="100%" height={isMobile ? 260 : 320} aria-hidden="true">
        <BarChart data={formatted} margin={isMobile ? { left: -8 } : undefined} barGap={4}>
          {/* Hatched means still scheduled, as in the category lists. The faint fill
              behind the stripes keeps a phone's 5px bars from breaking into pieces. */}
          <defs>
            <pattern
              id={PLANNED_INVESTMENT_HATCH}
              width={6}
              height={6}
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width={6} height={6} fill={theme.series.investment} fillOpacity={0.3} />
              <rect width={3} height={6} fill={theme.series.investment} />
            </pattern>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={theme.gridColor} vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: theme.textColor, fontSize: isMobile ? 12 : 14 }}
          />
          {/* Kept on phones with fewer ticks: without a scale the bar heights
              mean nothing. Compact currency in the UI's language: "R$ 16 mil"
              in Portuguese, "R$16K" in English. */}
          <YAxis
            tickFormatter={(v: number) => formatCompactCurrency(v, undefined, locale)}
            tick={{ fill: theme.textColor, fontSize: isMobile ? 12 : 14 }}
            tickLine={false}
            axisLine={false}
            tickCount={isMobile ? 3 : 5}
            width={isMobile ? 56 : 72}
            {...(ticks && { ticks, domain: [ticks[0] ?? 0, ticks[ticks.length - 1] ?? 0] })}
          />
          <Tooltip
            cursor={{ fill: theme.cursorFill }}
            formatter={(value: number) => formatCurrency(value)}
            labelFormatter={labelFor}
            separator=": "
            contentStyle={{
              backgroundColor: theme.tooltipBg,
              border: `1px solid ${theme.tooltipBorder}`,
              borderRadius: 12,
              boxShadow: "0 10px 30px -10px rgba(0,0,0,0.25)",
              padding: "8px 12px",
              fontSize: 13,
            }}
            itemStyle={{ color: theme.textColor }}
            labelStyle={{ color: theme.textColor, fontWeight: 600, marginBottom: 4 }}
          />
          {/* Legend text in the text colour, the series colour only on the dot:
              text wears the text tokens, never a series colour. */}
          <Legend
            iconType="circle"
            wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
            formatter={(value: string) => <span style={{ color: theme.textColor }}>{value}</span>}
          />
          <Bar
            dataKey="totalIncome"
            name={t("legendIncome")}
            fill={theme.series.income}
            radius={[5, 5, 0, 0]}
            maxBarSize={48}
          />
          <Bar
            dataKey="totalExpenses"
            name={t("legendExpenses")}
            fill={theme.series.expense}
            radius={[5, 5, 0, 0]}
            maxBarSize={48}
          />
          <Bar
            dataKey="totalInvestments"
            name={t("legendInvestments")}
            fill={theme.series.investment}
            radius={[5, 5, 0, 0]}
            maxBarSize={48}
          />
          <Bar
            dataKey="plannedInvestments"
            name={t("legendPlannedInvestments")}
            fill={`url(#${PLANNED_INVESTMENT_HATCH})`}
            radius={[5, 5, 0, 0]}
            maxBarSize={48}
          />
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}
