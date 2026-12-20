"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useLocale, useTranslations } from "next-intl";
import { formatCurrency } from "@arcula/shared-utils";
import { useChartTheme } from "@/components/charts/chart-utils";
import { formatMonthLabel, formatMonthTick } from "@/lib/month-label";
import type { EvolutionPoint } from "../lib/evolution";

const EVOLUTION_COLOR = "#10b981";
const EVOLUTION_CHART_HEIGHT = 160;

/** A position's balance by month: realized as a solid line, planned as a dashed one, the target as a guide. */
export function InvestmentEvolutionChart({
  points,
  target,
}: {
  points: EvolutionPoint[];
  target: number | null;
}) {
  const t = useTranslations("investments");
  const locale = useLocale();
  const theme = useChartTheme();
  const compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
  // The first tick carries the year, as does every January after it.
  const data = points.map((p, i) => ({ ...p, label: formatMonthTick(p.month, locale, i === 0) }));
  const tick = { fontSize: 12, fill: theme.textColor };

  return (
    <figure role="img" aria-label={t("evolutionChartAria")}>
      <figcaption className="sr-only">
        <table>
          <caption>{t("evolutionTitle")}</caption>
          <thead>
            <tr>
              <th>{t("evolutionMonth")}</th>
              <th>{t("evolutionActual")}</th>
              <th>{t("evolutionProjected")}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((p) => (
              <tr key={p.month}>
                <td>{formatMonthLabel(p.month, locale)}</td>
                <td>{p.actual != null ? formatCurrency(p.actual) : "—"}</td>
                <td>{p.projected != null ? formatCurrency(p.projected) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figcaption>
      <ResponsiveContainer width="100%" height={EVOLUTION_CHART_HEIGHT} aria-hidden="true">
        <LineChart data={data} margin={{ top: 12, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={theme.gridColor} vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={tick}
            interval="preserveStartEnd"
            minTickGap={12}
          />
          {/* 56px: at 44 the "2" of "25,5 mil" was cut off. */}
          <YAxis
            width={56}
            tickLine={false}
            axisLine={false}
            tick={tick}
            tickFormatter={(v: number) => compact.format(v)}
            domain={[(min: number) => Math.min(0, min), "auto"]}
          />
          <Tooltip
            cursor={{ stroke: theme.gridColor, strokeWidth: 1 }}
            formatter={(value: number) => formatCurrency(value)}
            contentStyle={{
              backgroundColor: theme.tooltipBg,
              border: `1px solid ${theme.tooltipBorder}`,
              borderRadius: 12,
              boxShadow: "0 10px 30px -10px rgba(0,0,0,0.25)",
              padding: "8px 12px",
              fontSize: 12,
            }}
            itemStyle={{ color: theme.textColor }}
            labelStyle={{ color: theme.textColor, fontWeight: 600, marginBottom: 4 }}
          />
          {target != null && (
            <ReferenceLine
              y={target}
              stroke={theme.textColor}
              strokeDasharray="2 4"
              strokeWidth={1}
              ifOverflow="extendDomain"
              label={{
                value: t("evolutionTarget"),
                position: "insideTopLeft",
                fontSize: 12,
                fill: theme.textColor,
              }}
            />
          )}
          <Line
            type="linear"
            dataKey="actual"
            name={t("evolutionActual")}
            stroke={EVOLUTION_COLOR}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: theme.tooltipBg }}
            connectNulls={false}
          />
          <Line
            type="linear"
            dataKey="projected"
            name={t("evolutionProjected")}
            stroke={EVOLUTION_COLOR}
            strokeWidth={2}
            strokeDasharray="5 4"
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: theme.tooltipBg }}
            connectNulls={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}
