import { router } from "expo-router";
import { useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { formatCurrency, portfolioBreakdown } from "@arcula/shared-utils";

import { useInvestmentSummary, useInvestments } from "@/api/use-finances";
import { Fab } from "@/components/fab";
import { HBar } from "@/components/charts";
import { InvestmentCard } from "@/components/investments/investment-card";
import {
  Card,
  Money,
  Screen,
  SectionLabel,
  Segmented,
  Spinner,
  useTabBarSpace,
} from "@/components/ui";
import { INVESTMENT_TYPE_LABEL, activeInvestments } from "@/lib/investment";
import { useMonth } from "@/lib/month";
import { radius, spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

type Filter = "all" | "active" | "planned";

const FILTER_OPTIONS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "planned", label: "Planned" },
];

export default function InvestmentsScreen() {
  const { month } = useMonth();
  const { data, isLoading, error, refetch, isRefetching } = useInvestments();
  const { data: summary } = useInvestmentSummary(month);
  const { colors, styles } = useThemedStyles(makeStyles);
  const tabBarSpace = useTabBarSpace();
  const [filter, setFilter] = useState<Filter>("active");

  const all = useMemo(() => data ?? [], [data]);
  const active = activeInvestments(all);
  const planned = all.filter((i) => i.isPlanned);

  const visible = filter === "active" ? active : filter === "planned" ? planned : all;

  const breakdown = useMemo(() => {
    const rows = portfolioBreakdown(all).map((slice) => ({ type: slice.type, value: slice.total }));
    const totalActive = rows.reduce((sum, row) => sum + row.value, 0);
    return { rows, totalActive };
  }, [all]);

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace + spacing.lg }]}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={colors.primary}
          />
        }
      >
        <Text style={styles.heading}>Investments</Text>

        {isLoading ? (
          <Spinner />
        ) : error ? (
          <Card>
            <Text style={styles.muted}>
              Couldn&apos;t load your investments. Pull down to retry.
            </Text>
          </Card>
        ) : (
          <>
            {summary ? (
              <View style={styles.hero}>
                <Text style={styles.heroLabel}>Active invested</Text>
                <Money value={summary.totalActive} tone="inverse" style={styles.heroAmount} />
                {/* Only CDI-linked positions are projected: today's CDI says
                    nothing about stocks, FIIs or crypto. */}
                {summary.activeCdiYield.invested > 0 ? (
                  <View style={styles.heroStats}>
                    <View style={styles.heroStat}>
                      <Text style={styles.heroStatLabel}>CDI-linked in 12m</Text>
                      <Money
                        value={summary.activeCdiYield.projectedTotal12m}
                        tone="inverse"
                        style={styles.heroStatValue}
                      />
                    </View>
                    <View style={styles.heroDivider} />
                    <View style={styles.heroStat}>
                      <Text style={styles.heroStatLabel}>
                        Yield @ {Math.round(summary.activeCdiYield.annualRate * 100)}% CDI
                      </Text>
                      <Text style={styles.heroYield}>
                        +{formatCurrency(summary.activeCdiYield.projectedYield12m)}
                      </Text>
                    </View>
                  </View>
                ) : (
                  <Text style={styles.heroStatLabel}>No position follows CDI</Text>
                )}
                {/* Planned positions and aportes count here: what the portfolio
                    holds at the end of the selected month if the plan happens. */}
                <View style={styles.heroFooter}>
                  <Text style={styles.heroStatLabel}>With planned, by month end</Text>
                  <Money
                    value={summary.projectedTotal}
                    tone="inverse"
                    style={styles.heroStatValue}
                  />
                </View>
              </View>
            ) : null}

            {breakdown.rows.length > 0 ? (
              <View style={styles.section}>
                <SectionLabel>Portfolio breakdown</SectionLabel>
                <Card style={styles.breakdownCard}>
                  {breakdown.rows.map((row) => (
                    <HBar
                      key={row.type}
                      label={INVESTMENT_TYPE_LABEL[row.type]}
                      value={row.value}
                      max={breakdown.totalActive}
                      rightLabel={formatCurrency(row.value)}
                    />
                  ))}
                </Card>
              </View>
            ) : null}

            <Segmented options={FILTER_OPTIONS} value={filter} onChange={setFilter} />

            {visible.length === 0 ? (
              <Card>
                <Text style={styles.muted}>
                  {filter === "planned"
                    ? "No planned investments yet."
                    : filter === "active"
                      ? "No active investments yet. Tap + to add one."
                      : "No investments yet. Tap + to add one."}
                </Text>
              </Card>
            ) : (
              visible.map((inv) => <InvestmentCard key={inv.id} investment={inv} />)
            )}
          </>
        )}
      </ScrollView>
      <Fab label="Add investment" onPress={() => router.push("/new-investment")} />
    </Screen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: { padding: spacing.lg, gap: spacing.lg },
    heading: { fontSize: 28, fontWeight: "800", color: colors.foreground, letterSpacing: -0.5 },
    muted: { fontSize: 13, color: colors.mutedForeground },
    section: { gap: spacing.sm },
    hero: {
      backgroundColor: colors.primary,
      borderRadius: radius.lg,
      padding: spacing.xl,
      gap: spacing.xs,
    },
    heroLabel: { color: colors.mint, fontSize: 13, fontWeight: "600" },
    heroAmount: {
      color: colors.primaryForeground,
      fontSize: 36,
      fontWeight: "800",
      letterSpacing: -1,
    },
    heroStats: { flexDirection: "row", alignItems: "center", marginTop: spacing.lg },
    heroStat: { flex: 1, gap: 2 },
    heroStatLabel: { color: colors.mint, fontSize: 12 },
    heroStatValue: { color: colors.primaryForeground, fontSize: 16, fontWeight: "700" },
    heroFooter: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: "#ffffff33",
    },
    heroYield: { color: colors.mint, fontSize: 16, fontWeight: "700" },
    heroDivider: {
      width: StyleSheet.hairlineWidth,
      alignSelf: "stretch",
      backgroundColor: "#ffffff33",
      marginHorizontal: spacing.lg,
    },
    breakdownCard: { gap: spacing.md },
  });
