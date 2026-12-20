import type { ReactNode } from "react";
import { Redirect } from "expo-router";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { formatCurrency } from "@arcula/shared-utils";

import {
  useAnomalies,
  useBudgetRecommendations,
  useCashflowForecast,
  useHealthScore,
  useInsights,
  useUpdateBudgetGroup,
} from "@/api/use-finances";
import { HBar } from "@/components/charts";
import { MonthSwitcher } from "@/components/month-switcher";
import { ScreenHeader } from "@/components/screen-header";
import { Button, Card, Money, Muted, Screen, SectionLabel, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useMonth } from "@/lib/month";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useMutationErrorAlert } from "@/lib/mutation-error";

export default function InsightsScreen() {
  const alertError = useMutationErrorAlert();
  const { session } = useAuth();
  const { month } = useMonth();
  const { colors, styles } = useThemedStyles(makeStyles);

  const ins = useInsights(month);
  const health = useHealthScore(month);
  const anomalies = useAnomalies(month);
  const cashflow = useCashflowForecast(month);
  const budget = useBudgetRecommendations(month);
  const updateBudget = useUpdateBudgetGroup();

  if (!session) return <Redirect href="/sign-in" />;

  return (
    <Screen>
      <ScreenHeader title="AI insights" />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={ins.isFetching}
            onRefresh={() => ins.refetch()}
            tintColor={colors.primary}
          />
        }
      >
        <MonthSwitcher />

        <AiCard
          title="Insights"
          isFetching={ins.isFetching}
          isError={ins.isError}
          hasData={!!ins.data}
          onGenerate={() => ins.refetch()}
        >
          {ins.data?.insights.map((text, i) => (
            <View key={i} style={styles.bullet}>
              <Text style={styles.dot}>•</Text>
              <Text style={styles.bulletText}>{text}</Text>
            </View>
          ))}
        </AiCard>

        <AiCard
          title="Health score"
          isFetching={health.isFetching}
          isError={health.isError}
          hasData={!!health.data}
          onGenerate={() => health.refetch()}
        >
          {health.data ? (
            <View style={styles.healthBody}>
              <View style={styles.healthHead}>
                <Text style={styles.score}>{health.data.score}</Text>
                <Text style={styles.rating}>{health.data.rating}</Text>
              </View>
              <Text style={styles.body}>{health.data.summary}</Text>
              {health.data.components.length > 0 ? (
                <View style={styles.bars}>
                  {health.data.components.map((c, i) => (
                    <HBar
                      key={i}
                      label={c.key}
                      value={c.score}
                      max={100}
                      color={
                        c.score >= 80
                          ? colors.income
                          : c.score >= 60
                            ? colors.accent
                            : colors.expense
                      }
                      rightLabel={String(c.score)}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}
        </AiCard>

        <AiCard
          title="Anomalies"
          isFetching={anomalies.isFetching}
          isError={anomalies.isError}
          hasData={!!anomalies.data}
          onGenerate={() => anomalies.refetch()}
        >
          {anomalies.data && anomalies.data.anomalies.length === 0 ? (
            <Muted>No anomalies detected this month.</Muted>
          ) : (
            anomalies.data?.anomalies.map((a, i) => (
              <View key={i} style={styles.item}>
                <View style={styles.anomalyHead}>
                  <Text style={styles.itemTitle}>{a.title}</Text>
                  <Money value={a.amount} tone={a.severity === "warning" ? "expense" : "default"} />
                </View>
                <Text style={styles.body}>{a.message}</Text>
              </View>
            ))
          )}
        </AiCard>

        <AiCard
          title="Month-end projection"
          isFetching={cashflow.isFetching}
          isError={cashflow.isError}
          hasData={!!cashflow.data}
          onGenerate={() => cashflow.refetch()}
        >
          {cashflow.data ? (
            <View style={styles.healthBody}>
              <Text style={styles.body}>{cashflow.data.summary}</Text>
              <View style={styles.balanceRow}>
                <Text style={styles.balanceLabel}>Projected end balance</Text>
                <Money
                  value={cashflow.data.projectedEndBalance}
                  tone={cashflow.data.projectedEndBalance >= 0 ? "income" : "expense"}
                />
              </View>
              <View style={styles.breakdown}>
                <View style={styles.balanceRow}>
                  <Text style={styles.balanceLabel}>Current position</Text>
                  <Money value={cashflow.data.currentPosition} />
                </View>
                <View style={styles.balanceRow}>
                  <Text style={styles.balanceLabel}>Expected inflows</Text>
                  <Money value={cashflow.data.expectedInflows} tone="income" />
                </View>
                <View style={styles.balanceRow}>
                  <Text style={styles.balanceLabel}>Expected outflows</Text>
                  <Money value={cashflow.data.expectedOutflows} tone="expense" />
                </View>
              </View>
            </View>
          ) : null}
        </AiCard>

        <AiCard
          title="Budget tips"
          isFetching={budget.isFetching}
          isError={budget.isError}
          hasData={!!budget.data}
          onGenerate={() => budget.refetch()}
        >
          {budget.data && budget.data.recommendations.length === 0 ? (
            <Muted>No budget tips right now.</Muted>
          ) : (
            budget.data?.recommendations.map((r, i) => (
              <View key={i} style={styles.item}>
                <Text style={styles.itemTitle}>{r.name}</Text>
                <Text style={styles.tipChange}>
                  {formatCurrency(r.currentTarget)} → {formatCurrency(r.recommendedTarget)}
                </Text>
                <Text style={styles.body}>{r.rationale}</Text>
                <Button
                  label="Apply"
                  variant="ghost"
                  disabled={r.currentTarget === r.recommendedTarget}
                  loading={updateBudget.isPending}
                  onPress={() =>
                    updateBudget.mutate(
                      {
                        id: r.budgetGroupId,
                        input: { monthlyTarget: r.recommendedTarget },
                      },
                      { onError: alertError },
                    )
                  }
                />
              </View>
            ))
          )}
        </AiCard>
      </ScrollView>
    </Screen>
  );
}

function AiCard({
  title,
  isFetching,
  isError,
  hasData,
  onGenerate,
  children,
}: {
  title: string;
  isFetching: boolean;
  isError: boolean;
  hasData: boolean;
  onGenerate: () => void;
  children: ReactNode;
}) {
  const { styles } = useThemedStyles(makeStyles);
  return (
    <View style={styles.cardGroup}>
      <SectionLabel>{title}</SectionLabel>
      <Card>
        {isFetching ? (
          <Spinner />
        ) : isError ? (
          <Muted>Couldn&apos;t generate this. Tap Generate to retry.</Muted>
        ) : hasData ? (
          <View style={styles.results}>{children}</View>
        ) : (
          <Button label="Generate" onPress={onGenerate} />
        )}
      </Card>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: { padding: spacing.lg, gap: spacing.lg },
    cardGroup: { gap: spacing.sm },
    results: { gap: spacing.md },
    bullet: { flexDirection: "row", gap: spacing.sm },
    dot: { fontSize: 14, color: colors.primary, lineHeight: 20 },
    bulletText: { flex: 1, fontSize: 14, color: colors.foreground, lineHeight: 20 },
    healthBody: { gap: spacing.md },
    healthHead: { flexDirection: "row", alignItems: "baseline", gap: spacing.sm },
    score: { fontSize: 36, fontWeight: "800", color: colors.primary },
    rating: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.mutedForeground,
      textTransform: "capitalize",
    },
    body: { fontSize: 14, color: colors.foreground, lineHeight: 20 },
    bars: { gap: spacing.sm },
    item: { gap: spacing.xs },
    itemTitle: { fontSize: 15, fontWeight: "700", color: colors.foreground },
    anomalyHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    tipChange: { fontSize: 13, fontWeight: "600", color: colors.primary },
    breakdown: { gap: spacing.xs },
    balanceRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    balanceLabel: { fontSize: 14, color: colors.mutedForeground },
  });
