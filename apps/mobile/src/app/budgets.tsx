import { Redirect, router } from "expo-router";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import type { BudgetGroupSummary } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";

import {
  useBudgetRecommendations,
  useMonthlySummary,
  useUpdateBudgetGroup,
} from "@/api/use-finances";
import { Fab } from "@/components/fab";
import { MonthSwitcher } from "@/components/month-switcher";
import { ScreenHeader } from "@/components/screen-header";
import { Button, Card, Muted, ProgressBar, Screen, SectionLabel, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { budgetRemainingLabel, computeBudgetProgress } from "@/lib/budget";
import { useMonth } from "@/lib/month";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useMutationErrorAlert } from "@/lib/mutation-error";

export default function BudgetsScreen() {
  const alertError = useMutationErrorAlert();
  const { session } = useAuth();
  const { month } = useMonth();
  const { data, isLoading, error, refetch, isRefetching } = useMonthlySummary(month);
  const recs = useBudgetRecommendations(month);
  const updateBudget = useUpdateBudgetGroup();
  const { colors, styles } = useThemedStyles(makeStyles);

  if (!session) return <Redirect href="/sign-in" />;

  const groups = data?.budgetGroupSummary ?? [];
  const totalIncome = data?.totalIncome ?? 0;
  const totalTargets = groups.reduce((sum, group) => sum + group.monthlyTarget, 0);
  const overIncome = totalIncome > 0 && totalTargets > totalIncome;

  return (
    <Screen>
      <ScreenHeader title="Budgets" />
      <View style={styles.switcher}>
        <MonthSwitcher />
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={colors.primary}
          />
        }
      >
        {isLoading ? (
          <Spinner />
        ) : error ? (
          <Card>
            <Text style={styles.muted}>Couldn&apos;t load budgets. Pull down to retry.</Text>
          </Card>
        ) : (
          <>
            {overIncome ? (
              <Card style={styles.warningCard}>
                <Text style={styles.warning}>
                  Your budgets total {formatCurrency(totalTargets)}, more than your{" "}
                  {formatCurrency(totalIncome)} income.
                </Text>
              </Card>
            ) : null}

            <View style={styles.recGroup}>
              <SectionLabel>Suggested budgets</SectionLabel>
              <Card style={styles.recCard}>
                {recs.isFetching ? (
                  <Spinner />
                ) : recs.isError ? (
                  <Muted>Couldn&apos;t generate suggestions. Tap Generate to retry.</Muted>
                ) : recs.data ? (
                  recs.data.recommendations.length === 0 ? (
                    <Muted>No tips right now.</Muted>
                  ) : (
                    recs.data.recommendations.map((r) => (
                      <View key={r.budgetGroupId} style={styles.rec}>
                        <Text style={styles.recName}>{r.name}</Text>
                        <Text style={styles.recChange}>
                          {formatCurrency(r.currentTarget)} → {formatCurrency(r.recommendedTarget)}
                        </Text>
                        <Text style={styles.recRationale}>{r.rationale}</Text>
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
                  )
                ) : (
                  <Button label="Generate" onPress={() => recs.refetch()} />
                )}
              </Card>
            </View>

            {groups.length === 0 ? (
              <Card>
                <Text style={styles.muted}>No budgets yet.</Text>
              </Card>
            ) : (
              groups.map((group) => <BudgetCard key={group.budgetGroupId} group={group} />)
            )}
          </>
        )}
      </ScrollView>
      <Fab label="Add budget" onPress={() => router.push("/new-budget")} />
    </Screen>
  );
}

function BudgetCard({ group }: { group: BudgetGroupSummary }) {
  const { colors, styles } = useThemedStyles(makeStyles);
  const progress = computeBudgetProgress(group);
  const { pct, over, reached } = progress;
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/new-budget", params: { id: group.budgetGroupId } })}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Card style={styles.card}>
        <View style={styles.header}>
          <View style={[styles.dot, { backgroundColor: group.color ?? colors.accent }]} />
          <Text style={styles.name} numberOfLines={1}>
            {group.name}
          </Text>
          <Text style={styles.amounts}>
            {formatCurrency(group.actual)} / {formatCurrency(group.monthlyTarget)}
          </Text>
        </View>
        <ProgressBar value={pct} over={over} reached={reached} />
        <Text style={over ? styles.over : styles.remaining}>
          {budgetRemainingLabel(progress, formatCurrency)}
        </Text>
      </Card>
    </Pressable>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    switcher: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
    content: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md },
    muted: { fontSize: 13, color: colors.mutedForeground },
    warningCard: { borderColor: colors.expense, borderWidth: 1 },
    warning: { fontSize: 13, fontWeight: "600", color: colors.expense },
    recGroup: { gap: spacing.sm },
    recCard: { gap: spacing.md },
    rec: { gap: spacing.xs },
    recName: { fontSize: 15, fontWeight: "700", color: colors.foreground },
    recChange: { fontSize: 13, fontWeight: "600", color: colors.primary },
    recRationale: { fontSize: 13, color: colors.mutedForeground, lineHeight: 18 },
    pressed: { opacity: 0.7 },
    card: { gap: spacing.sm },
    header: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
    dot: { width: 10, height: 10, borderRadius: 5 },
    name: { flex: 1, fontSize: 15, fontWeight: "600", color: colors.foreground },
    amounts: { fontSize: 13, color: colors.mutedForeground },
    remaining: { fontSize: 12, color: colors.mutedForeground },
    over: { fontSize: 12, fontWeight: "600", color: colors.expense },
  });
