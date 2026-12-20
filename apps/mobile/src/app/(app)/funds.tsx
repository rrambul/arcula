import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import type { Fund } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";

import { useFunds, useUpdateFund } from "@/api/use-finances";
import { Fab } from "@/components/fab";
import { Badge, Card, Money, ProgressBar, Screen, Spinner, useTabBarSpace } from "@/components/ui";
import { computeFundProgress } from "@/lib/fund";
import { radius, spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useMutationErrorAlert } from "@/lib/mutation-error";

export default function FundsScreen() {
  const { data, isLoading, error, refetch, isRefetching } = useFunds();
  const { colors, styles } = useThemedStyles(makeStyles);
  const tabBarSpace = useTabBarSpace();
  const funds = (data ?? []).filter((f) => f.parentId == null);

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
        <Text style={styles.heading}>Goals</Text>

        {isLoading ? (
          <Spinner />
        ) : error ? (
          <Card>
            <Text style={styles.muted}>Couldn&apos;t load your goals. Pull down to retry.</Text>
          </Card>
        ) : funds.length === 0 ? (
          <Card>
            <Text style={styles.muted}>No goals yet. Tap + to add one.</Text>
          </Card>
        ) : (
          funds.map((fund) => <FundCard key={fund.id} fund={fund} />)
        )}
      </ScrollView>
      <Fab label="Add goal" onPress={() => router.push("/new-fund")} />
    </Screen>
  );
}

function FundCard({ fund }: { fund: Fund }) {
  const alertError = useMutationErrorAlert();
  const { colors, styles } = useThemedStyles(makeStyles);
  const updateFund = useUpdateFund();
  const { totalAmount, plannedContributions, spent, available, goalPct, reached, daysLeft } =
    computeFundProgress(fund);

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.push({ pathname: "/new-fund", params: { id: fund.id } })}
          style={({ pressed }) => [styles.headerMain, pressed && styles.headerPressed]}
          hitSlop={6}
        >
          <View style={styles.titleRow}>
            <Text style={styles.name}>{fund.name}</Text>
            {fund.isPlanned ? <Badge label="Planned" color={colors.mutedForeground} /> : null}
          </View>
          {fund.description ? <Text style={styles.muted}>{fund.description}</Text> : null}
        </Pressable>
        <Pressable
          onPress={() =>
            updateFund.mutate(
              { id: fund.id, input: { isPlanned: !fund.isPlanned } },
              { onError: alertError },
            )
          }
          style={({ pressed }) => [styles.toggleBtn, pressed && styles.headerPressed]}
          hitSlop={8}
          accessibilityLabel={fund.isPlanned ? "Mark goal as active" : "Mark goal as planned"}
        >
          <Ionicons
            name={fund.isPlanned ? "checkmark-circle-outline" : "time-outline"}
            size={20}
            color={colors.primary}
          />
        </Pressable>
      </View>

      <View style={styles.rows}>
        <Row label="Total" value={formatCurrency(totalAmount)} />
        {plannedContributions > 0 ? (
          <Row label="Planned" value={formatCurrency(plannedContributions)} />
        ) : null}
        {spent > 0 ? <Row label="Spent" value={formatCurrency(spent)} tone="expense" /> : null}
        <View style={styles.availableRow}>
          <Text style={styles.availableLabel}>Available</Text>
          <Money
            value={available}
            tone={available >= 0 ? "income" : "expense"}
            style={styles.availableValue}
          />
        </View>
      </View>

      {goalPct != null ? (
        <View style={styles.goal}>
          <View style={styles.goalHeader}>
            <Text style={styles.goalLabel}>Goal progress</Text>
            <Text style={styles.goalAmounts}>
              {formatCurrency(totalAmount)} / {formatCurrency(fund.targetAmount ?? 0)}
            </Text>
          </View>
          <ProgressBar value={goalPct} reached={reached} />
          <View style={styles.goalFooter}>
            <Text style={styles.muted}>{goalPct}%</Text>
            {reached ? (
              <Text style={styles.reached}>Goal reached</Text>
            ) : daysLeft != null ? (
              <Text style={daysLeft < 0 ? styles.overdue : styles.muted}>
                {daysLeft < 0 ? `${-daysLeft}d overdue` : `${daysLeft}d left`}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/fund-contribution",
              params: { fundId: fund.id, fundName: fund.name },
            })
          }
          style={({ pressed }) => [styles.actionBtn, pressed && styles.addPressed]}
          hitSlop={6}
        >
          <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
          <Text style={styles.addText}>Add contribution</Text>
        </Pressable>
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/fund-contributions",
              params: { fundId: fund.id, fundName: fund.name },
            })
          }
          style={({ pressed }) => [styles.actionBtn, pressed && styles.addPressed]}
          hitSlop={6}
        >
          <Ionicons name="list-outline" size={18} color={colors.primary} />
          <Text style={styles.addText}>View contributions</Text>
        </Pressable>
      </View>
    </Card>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: "expense" }) {
  const { colors, styles } = useThemedStyles(makeStyles);
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, tone === "expense" && { color: colors.expense }]}>
        {value}
      </Text>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: { padding: spacing.lg, gap: spacing.lg },
    heading: { fontSize: 28, fontWeight: "800", color: colors.foreground, letterSpacing: -0.5 },
    muted: { fontSize: 13, color: colors.mutedForeground },
    card: { gap: spacing.md },
    header: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
    headerMain: { flex: 1, gap: 2 },
    titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
    name: { fontSize: 17, fontWeight: "700", color: colors.foreground },
    headerPressed: { opacity: 0.6 },
    toggleBtn: { padding: 2 },
    rows: { gap: spacing.sm },
    row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    rowLabel: { fontSize: 14, color: colors.mutedForeground },
    rowValue: { fontSize: 14, fontWeight: "600", color: colors.foreground },
    availableRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 2,
    },
    availableLabel: { fontSize: 14, color: colors.mutedForeground },
    availableValue: { fontSize: 18 },
    goal: {
      gap: spacing.sm,
      backgroundColor: colors.muted,
      borderRadius: radius.sm,
      padding: spacing.md,
    },
    goalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    goalLabel: { fontSize: 13, fontWeight: "600", color: colors.foreground },
    goalAmounts: { fontSize: 12, color: colors.mutedForeground },
    goalFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    reached: { fontSize: 12, fontWeight: "600", color: colors.income },
    overdue: { fontSize: 12, color: colors.expense },
    actions: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      paddingTop: spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    actionBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.sm,
    },
    addPressed: { opacity: 0.6 },
    addText: { fontSize: 14, fontWeight: "600", color: colors.primary },
  });
