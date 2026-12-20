import { router } from "expo-router";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { formatCurrency, realizedShare } from "@arcula/shared-utils";

import { useInvestmentSummary, useMonthlySummary } from "@/api/use-finances";
import { Donut, HBar, StatTile } from "@/components/charts";
import { Fab } from "@/components/fab";
import { MonthSwitcher } from "@/components/month-switcher";
import {
  Button,
  Card,
  Money,
  Screen,
  SectionLabel,
  Spinner,
  useTabBarSpace,
} from "@/components/ui";
import { useMonth } from "@/lib/month";
import { radius, spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

/** Previous "YYYY-MM" string for a given month. */
function previousMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return month;
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

/**
 * One planned-vs-realized row: the realized amount against the month's full
 * plan (realized + still planned + overdue), as the web dashboard reads it.
 */
function PlanBar({
  label,
  planned,
  realized,
  overdue,
  color,
}: {
  label: string;
  planned: number;
  realized: number;
  overdue: number;
  color: string;
}) {
  const { total, realizedPct } = realizedShare(planned, realized, overdue);
  return (
    <HBar
      label={label}
      value={realized}
      max={total}
      color={color}
      rightLabel={`${formatCurrency(realized)} of ${formatCurrency(total)} (${realizedPct}%)`}
    />
  );
}

export default function DashboardScreen() {
  const { month } = useMonth();
  const prevMonth = previousMonth(month);
  const { data, isLoading, error, refetch, isRefetching } = useMonthlySummary(month);
  const { data: prevData } = useMonthlySummary(prevMonth);
  const { data: investments } = useInvestmentSummary(month);
  const hasCdiProjection = (investments?.activeCdiYield.invested ?? 0) > 0;
  const { colors, styles } = useThemedStyles(makeStyles);
  const tabBarSpace = useTabBarSpace();

  const delta = data && prevData ? data.balance - prevData.balance : null;
  const pvr = data?.plannedVsRealized;
  const budgets = data?.budgetGroupSummary ?? [];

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
        <MonthSwitcher />

        {isLoading ? (
          <Spinner />
        ) : error ? (
          <Card>
            <Text style={styles.errorText}>
              Couldn&apos;t load your summary. Pull down to retry.
            </Text>
          </Card>
        ) : data ? (
          <>
            <View style={styles.hero}>
              <Text style={styles.heroLabel}>Balance</Text>
              <Money value={data.balance} tone="inverse" style={styles.heroAmount} />
              {delta !== null && delta !== 0 ? (
                <View
                  style={[
                    styles.deltaBadge,
                    { backgroundColor: delta >= 0 ? colors.income + "33" : colors.expense + "33" },
                  ]}
                >
                  <Text
                    style={[
                      styles.deltaText,
                      { color: delta >= 0 ? colors.income : colors.expense },
                    ]}
                  >
                    {delta >= 0 ? "▲" : "▼"} {formatCurrency(Math.abs(delta))} vs last month
                  </Text>
                </View>
              ) : null}
              <View style={styles.heroStats}>
                <View style={styles.heroStat}>
                  <Text style={styles.heroStatLabel}>Income</Text>
                  <Money value={data.totalIncome} tone="inverse" style={styles.heroStatValue} />
                </View>
                <View style={styles.heroDivider} />
                <View style={styles.heroStat}>
                  <Text style={styles.heroStatLabel}>Expenses</Text>
                  <Money value={data.totalExpenses} tone="inverse" style={styles.heroStatValue} />
                </View>
              </View>
            </View>

            <View style={styles.statRow}>
              <Card style={styles.statCard}>
                <Text style={styles.statLabel}>Invested</Text>
                <Money value={data.totalInvestments} style={styles.statValue} />
              </Card>
              <Card style={styles.statCard}>
                <Text style={styles.statLabel}>Net</Text>
                <Money
                  value={data.balance}
                  tone={data.balance >= 0 ? "income" : "expense"}
                  style={styles.statValue}
                />
              </Card>
            </View>

            <View style={styles.section}>
              <SectionLabel>Breakdown</SectionLabel>
              <Card>
                <Donut
                  slices={data.expensesByCategory.map((c) => ({
                    label: c.categoryName,
                    value: c.total,
                    color: c.color ?? colors.accent,
                  }))}
                />
              </Card>
            </View>

            {pvr ? (
              <View style={styles.section}>
                <SectionLabel>Planned vs realized</SectionLabel>
                <Card style={styles.barCard}>
                  <PlanBar
                    label="Expenses"
                    planned={pvr.plannedExpenses}
                    realized={pvr.realizedExpenses}
                    overdue={pvr.overdueExpenses}
                    color={colors.expense}
                  />
                  <PlanBar
                    label="Income"
                    planned={pvr.plannedIncome}
                    realized={pvr.realizedIncome}
                    overdue={pvr.overdueIncome}
                    color={colors.income}
                  />
                </Card>
              </View>
            ) : null}

            {budgets.length > 0 ? (
              <View style={styles.section}>
                <SectionLabel>Budgets</SectionLabel>
                <Card style={styles.barCard}>
                  {budgets.map((g) => (
                    <HBar
                      key={g.budgetGroupId}
                      label={g.name}
                      value={g.actual}
                      max={g.monthlyTarget}
                      color={g.color ?? colors.accent}
                      rightLabel={`${formatCurrency(g.actual)} / ${formatCurrency(g.monthlyTarget)}`}
                    />
                  ))}
                </Card>
              </View>
            ) : null}

            {investments ? (
              <View style={styles.section}>
                <SectionLabel>Investments</SectionLabel>
                <Card>
                  <View style={styles.tileRow}>
                    <StatTile
                      label="Active invested"
                      value={formatCurrency(investments.totalActive)}
                    />
                    {/* Only CDI-linked positions are projected. */}
                    {hasCdiProjection ? (
                      <StatTile
                        label="CDI-linked in 12m"
                        value={formatCurrency(investments.activeCdiYield.projectedTotal12m)}
                        tone="income"
                      />
                    ) : null}
                  </View>
                  <Text style={styles.cdiNote}>
                    {hasCdiProjection
                      ? `Yield @ ${Math.round(investments.activeCdiYield.annualRate * 100)}% CDI · +${formatCurrency(investments.activeCdiYield.projectedYield12m)}`
                      : "No position follows CDI"}
                  </Text>
                </Card>
              </View>
            ) : null}

            <View style={styles.section}>
              <SectionLabel>AI insights</SectionLabel>
              <Card style={styles.aiCard}>
                <Text style={styles.aiText}>
                  Let Arcula analyze this month&apos;s spending and surface what matters.
                </Text>
                <Button
                  label="View insights"
                  onPress={() => router.push("/insights")}
                  variant="primary"
                />
              </Card>
            </View>
          </>
        ) : null}
      </ScrollView>
      <Fab label="Add transaction" onPress={() => router.push("/new-transaction")} />
    </Screen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: { padding: spacing.lg, gap: spacing.lg },
    errorText: { color: colors.mutedForeground, fontSize: 14 },
    muted: { color: colors.mutedForeground, fontSize: 14 },
    hero: {
      backgroundColor: colors.primary,
      borderRadius: radius.lg,
      padding: spacing.xl,
      gap: spacing.xs,
    },
    heroLabel: { color: colors.mint, fontSize: 13, fontWeight: "600" },
    heroAmount: {
      color: colors.primaryForeground,
      fontSize: 40,
      fontWeight: "800",
      letterSpacing: -1,
    },
    deltaBadge: {
      alignSelf: "flex-start",
      borderRadius: radius.sm,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
    },
    deltaText: { fontSize: 12, fontWeight: "700" },
    heroStats: { flexDirection: "row", alignItems: "center", marginTop: spacing.lg },
    heroStat: { flex: 1, gap: 2 },
    heroStatLabel: { color: colors.mint, fontSize: 12 },
    heroStatValue: { color: colors.primaryForeground, fontSize: 16, fontWeight: "700" },
    heroDivider: {
      width: StyleSheet.hairlineWidth,
      alignSelf: "stretch",
      backgroundColor: "#ffffff33",
      marginHorizontal: spacing.lg,
    },
    statRow: { flexDirection: "row", gap: spacing.md },
    statCard: { flex: 1, gap: spacing.xs },
    statLabel: { color: colors.mutedForeground, fontSize: 13 },
    statValue: { fontSize: 18 },
    section: { gap: spacing.sm },
    barCard: { gap: spacing.md },
    tileRow: { flexDirection: "row", gap: spacing.md },
    cdiNote: { color: colors.mutedForeground, fontSize: 13, marginTop: spacing.md },
    aiCard: { gap: spacing.md },
    aiText: { color: colors.mutedForeground, fontSize: 14 },
  });
