"use client";

import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ReferenceLine,
} from "recharts";
import { IconChartArrowsVertical as ChartLineUp } from "@tabler/icons-react";
import { useLocale, useTranslations } from "next-intl";
import { formatCompactCurrency, formatCurrency } from "@arcula/shared-utils";
import { useChartTheme, useIsMobile } from "@/components/charts/chart-utils";
import { formatMonthLabel, formatMonthTick } from "@/lib/month-label";
import { niceTicks } from "@/lib/nice-ticks";
import type { ProjectionMonth } from "../lib/projection";

interface Props {
  data: ProjectionMonth[];
  goalTotal: number;
}

export function ProjectionChart({ data, goalTotal }: Props) {
  const t = useTranslations("projection");
  const locale = useLocale();
  const theme = useChartTheme();
  const isMobile = useIsMobile();

  if (!data.length) {
    return (
      <div className="flex h-64 flex-col items-center justify-center text-sm text-muted-foreground">
        <span className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-muted/60 text-muted-foreground/70">
          <ChartLineUp className="h-6 w-6" />
        </span>
        {t("noData")}
      </div>
    );
  }

  // "dez", "jan 27": the year shows on the first tick and on January. The
  // tooltip and the screen-reader table get the full month.
  const formatted = data.map((m, i) => ({
    ...m,
    label: formatMonthTick(m.month, locale, i === 0),
    fullLabel: formatMonthLabel(m.month, locale),
  }));
  const labelFor = (label: unknown) =>
    formatted.find((m) => m.label === label)?.fullLabel ?? String(label);
  const fontSize = isMobile ? 12 : 13;
  // The axis always reaches the goals' total, so goals far above the savings
  // still get their line and the gap between the two is what shows.
  const values = data.flatMap((m) => [m.cumulative, m.cumulativeWithYield]);
  const ticks = niceTicks(Math.min(...values), Math.max(...values, goalTotal), isMobile ? 3 : 5);

  return (
    <figure role="img" aria-label={t("chartAria")}>
      <figcaption className="sr-only">
        <table>
          <caption>{t("chartCaption")}</caption>
          <thead>
            <tr>
              <th>{t("tableMonth")}</th>
              <th>{t("tableNet")}</th>
              <th>{t("legendNoYield")}</th>
              <th>{t("legendWithYield")}</th>
            </tr>
          </thead>
          <tbody>
            {formatted.map((m) => (
              <tr key={m.month}>
                <td>{m.fullLabel}</td>
                <td>{formatCurrency(m.net)}</td>
                <td>{formatCurrency(m.cumulative)}</td>
                <td>{formatCurrency(m.cumulativeWithYield)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figcaption>
      <ResponsiveContainer width="100%" height={isMobile ? 260 : 320} aria-hidden="true">
        <ComposedChart
          data={formatted}
          margin={isMobile ? { left: 0, right: 8, top: 16 } : { right: 16, top: 16 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={theme.gridColor} vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: theme.textColor, fontSize }}
          />
          {/* Kept on phones with fewer ticks: without a scale the line means
              nothing. Compact currency in the UI's language: "R$ 16 mil" in
              Portuguese, "R$16K" in English. The ticks
              are set here (see `ticks` above): the reference line's own
              ifOverflow="extendDomain" does not reach the axis, as Recharts 2
              matches the two through default props React 19 no longer applies. */}
          <YAxis
            tickFormatter={(v: number) => formatCompactCurrency(v, undefined, locale)}
            tick={{ fill: theme.textColor, fontSize }}
            tickLine={false}
            axisLine={false}
            width={72}
            {...(ticks && { ticks, domain: [ticks[0] ?? 0, ticks[ticks.length - 1] ?? 0] })}
          />
          <Tooltip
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
          {/* Legend text in the text colour, the series colour only on the mark:
              text wears the text tokens, never a series colour. */}
          <Legend
            iconType="plainline"
            wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
            formatter={(value: string) => <span style={{ color: theme.textColor }}>{value}</span>}
          />
          {goalTotal > 0 && (
            <ReferenceLine
              y={goalTotal}
              ifOverflow="extendDomain"
              stroke={theme.textColor}
              strokeDasharray="5 4"
              label={{
                value: `${t("legendGoals")} ${formatCurrency(goalTotal)}`,
                position: "insideTopRight",
                fill: theme.textColor,
                fontSize: 12,
              }}
            />
          )}
          {/* The CDI yield is a light band above the no-yield line rather than
              a second line: the two differ by little and a dashed line hid
              under the solid one. The tooltip gives both values. The yield is
              an investment's return, so the band takes the investments slate;
              its edge is drawn at full strength to stay 3:1 on the dark card. */}
          <Area
            type="monotone"
            dataKey="cumulativeWithYield"
            name={t("legendWithYield")}
            stroke={theme.series.investment}
            strokeWidth={1.5}
            fill={theme.series.investment}
            fillOpacity={0.12}
            legendType="square"
            activeDot={{ r: 3 }}
          />
          <Line
            type="monotone"
            dataKey="cumulative"
            name={t("legendNoYield")}
            // The savings themselves, in ink: not income, so not green.
            stroke={theme.series.line}
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 4 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </figure>
  );
}
