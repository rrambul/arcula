import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";
import { formatCurrency } from "@arcula/shared-utils";
import { ACCENT_PALETTE, spacing, type ThemeColors } from "../lib/theme";
import { useThemedStyles } from "../lib/theme-context";

// StatTile is a UI tile, not a chart; it lives in ui.tsx and stays importable from here.
export { StatTile } from "./ui";

export interface Slice {
  label: string;
  value: number;
  color: string;
}

/** Picks a stable color for a slice, falling back to the palette by index. */
export function sliceColor(color: string | null | undefined, index: number): string {
  return color ?? ACCENT_PALETTE[index % ACCENT_PALETTE.length] ?? "#64748b";
}

/**
 * Donut chart with a legend. The ring is drawn with react-native-svg; the legend
 * (label · amount · %) is plain text so it's readable and testable even where
 * svg doesn't render. Empty data renders a muted "no data" line.
 */
export function Donut({
  slices,
  size = 160,
  thickness = 22,
}: {
  slices: Slice[];
  size?: number;
  thickness?: number;
}) {
  const { colors, styles } = useThemedStyles(makeStyles);
  const positive = slices.filter((s) => s.value > 0);
  const total = positive.reduce((sum, s) => sum + s.value, 0);

  if (total <= 0) {
    return <Text style={styles.muted}>No data to chart yet.</Text>;
  }

  const radiusValue = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radiusValue;
  let offset = 0;

  return (
    <View style={styles.donutWrap}>
      <Svg width={size} height={size}>
        <G transform={`rotate(-90, ${size / 2}, ${size / 2})`}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radiusValue}
            stroke={colors.muted}
            strokeWidth={thickness}
            fill="none"
          />
          {positive.map((s, i) => {
            const fraction = s.value / total;
            const dash = fraction * circumference;
            const circle = (
              <Circle
                key={`${s.label}-${i}`}
                cx={size / 2}
                cy={size / 2}
                r={radiusValue}
                stroke={sliceColor(s.color, i)}
                strokeWidth={thickness}
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-offset}
                fill="none"
              />
            );
            offset += dash;
            return circle;
          })}
        </G>
      </Svg>
      <View style={styles.legend}>
        {positive.map((s, i) => (
          <View key={`${s.label}-legend-${i}`} style={styles.legendRow}>
            <View style={[styles.legendDot, { backgroundColor: sliceColor(s.color, i) }]} />
            <Text style={styles.legendLabel} numberOfLines={1}>
              {s.label}
            </Text>
            <Text style={styles.legendValue}>{formatCurrency(s.value)}</Text>
            <Text style={styles.legendPct}>{Math.round((s.value / total) * 100)}%</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** A single labeled horizontal progress bar (category share, budget, portfolio). */
export function HBar({
  label,
  value,
  max,
  color,
  rightLabel,
}: {
  label: string;
  value: number;
  max: number;
  color?: string;
  rightLabel?: string;
}) {
  const { colors, styles } = useThemedStyles(makeStyles);
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <View style={styles.hbar}>
      <View style={styles.hbarHeader}>
        <Text style={styles.hbarLabel} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.hbarValue}>{rightLabel ?? formatCurrency(value)}</Text>
      </View>
      <View style={styles.hbarTrack}>
        <View
          style={[styles.hbarFill, { width: `${pct}%`, backgroundColor: color ?? colors.accent }]}
        />
      </View>
    </View>
  );
}

export interface TrendDatum {
  label: string;
  income: number;
  expenses: number;
}

/**
 * Grouped vertical bars comparing income vs. expenses across months. Drawn with
 * Views (no svg) so it's robust everywhere. Heights scale to the largest value.
 */
export function TrendBars({ data, height = 120 }: { data: TrendDatum[]; height?: number }) {
  const { colors, styles } = useThemedStyles(makeStyles);
  const max = Math.max(1, ...data.map((d) => Math.max(d.income, d.expenses)));

  return (
    <View>
      <View style={[styles.trendRow, { height }]}>
        {data.map((d, i) => (
          <View key={`${d.label}-${i}`} style={styles.trendGroup}>
            <View style={styles.trendBars}>
              <View
                style={[
                  styles.trendBar,
                  { height: (d.income / max) * height, backgroundColor: colors.income },
                ]}
              />
              <View
                style={[
                  styles.trendBar,
                  { height: (d.expenses / max) * height, backgroundColor: colors.expense },
                ]}
              />
            </View>
            <Text style={styles.trendLabel}>{d.label}</Text>
          </View>
        ))}
      </View>
      <View style={styles.trendLegend}>
        <View style={styles.legendRow}>
          <View style={[styles.legendDot, { backgroundColor: colors.income }]} />
          <Text style={styles.legendLabel}>Income</Text>
        </View>
        <View style={styles.legendRow}>
          <View style={[styles.legendDot, { backgroundColor: colors.expense }]} />
          <Text style={styles.legendLabel}>Expenses</Text>
        </View>
      </View>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    muted: { fontSize: 13, color: colors.mutedForeground },
    donutWrap: { alignItems: "center", gap: spacing.lg },
    legend: { alignSelf: "stretch", gap: spacing.sm },
    legendRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
    legendDot: { width: 10, height: 10, borderRadius: 5 },
    legendLabel: { flex: 1, fontSize: 13, color: colors.foreground },
    legendValue: { fontSize: 13, fontWeight: "600", color: colors.foreground },
    legendPct: { fontSize: 12, color: colors.mutedForeground, width: 40, textAlign: "right" },
    hbar: { gap: spacing.xs },
    hbarHeader: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm },
    hbarLabel: { flex: 1, fontSize: 13, color: colors.foreground },
    hbarValue: { fontSize: 13, fontWeight: "600", color: colors.foreground },
    hbarTrack: { height: 8, borderRadius: 4, backgroundColor: colors.muted, overflow: "hidden" },
    hbarFill: { height: 8, borderRadius: 4 },
    trendRow: { flexDirection: "row", alignItems: "flex-end", gap: spacing.sm },
    trendGroup: { flex: 1, alignItems: "center", gap: spacing.xs, justifyContent: "flex-end" },
    trendBars: { flexDirection: "row", alignItems: "flex-end", gap: 2 },
    trendBar: { width: 10, borderRadius: 2, minHeight: 2 },
    trendLabel: { fontSize: 10, color: colors.mutedForeground },
    trendLegend: { flexDirection: "row", gap: spacing.lg, marginTop: spacing.sm },
  });
