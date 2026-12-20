import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Investment } from "@arcula/shared-types";
import {
  formatCurrency,
  investedAmount,
  investmentTargetProgress,
  isStale,
  signedPercent,
} from "@arcula/shared-utils";

import { useUpdateInvestment } from "@/api/use-finances";
import { HBar } from "@/components/charts";
import { UpdateValueModal } from "@/components/investments/update-value-modal";
import { Badge, Card, Money } from "@/components/ui";
import { INVESTMENT_TYPE_LABEL } from "@/lib/investment";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useMutationErrorAlert } from "@/lib/mutation-error";

/** One position in the list: its return, target progress and the row of actions. */
export function InvestmentCard({ investment }: { investment: Investment }) {
  const alertError = useMutationErrorAlert();
  const { colors, styles } = useThemedStyles(makeStyles);
  const updateInvestment = useUpdateInvestment();
  const [updateTarget, setUpdateTarget] = useState<Investment | null>(null);

  const returnPercent = investment.returnPercent;
  const hasReturn = returnPercent != null;
  const positive = (returnPercent ?? 0) >= 0;
  const stale = isStale(investment.valueUpdatedAt);
  // Null unless the user set a target — positions without one show no bar.
  const target = investmentTargetProgress(investment);

  function togglePlanned() {
    updateInvestment.mutate(
      { id: investment.id, input: { isPlanned: !investment.isPlanned } },
      { onError: alertError },
    );
  }

  return (
    <Card style={styles.card}>
      <View style={styles.cardTop}>
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/investment-contribution",
              params: { investmentId: investment.id, investmentName: investment.name },
            })
          }
          style={({ pressed }) => [styles.cardBody, pressed && styles.cardPressed]}
        >
          <View style={styles.cardMain}>
            <Text style={styles.name} numberOfLines={1}>
              {investment.name}
            </Text>
            <View style={styles.metaRow}>
              <Badge label={INVESTMENT_TYPE_LABEL[investment.type]} color={colors.accent} />
              {hasReturn ? (
                <Text
                  style={[styles.returnPct, { color: positive ? colors.income : colors.expense }]}
                >
                  {signedPercent(returnPercent)}
                </Text>
              ) : null}
              {investment.xirr != null ? (
                <Text style={styles.xirr}>XIRR {signedPercent(investment.xirr)}</Text>
              ) : null}
            </View>
            {stale ? <Text style={styles.stale}>Value not updated in 30+ days</Text> : null}
          </View>
          <Money value={investedAmount(investment)} style={styles.amount} />
          <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
        </Pressable>
        <Pressable
          onPress={() =>
            router.push({ pathname: "/new-investment", params: { id: investment.id } })
          }
          style={({ pressed }) => [styles.editBtn, pressed && styles.cardPressed]}
          hitSlop={8}
        >
          <Ionicons name="pencil" size={16} color={colors.mutedForeground} />
        </Pressable>
      </View>

      {target ? (
        <View style={styles.targetBlock}>
          <HBar
            label="Target progress"
            value={target.current}
            max={target.target}
            color={target.reached ? colors.income : colors.primary}
            rightLabel={`${target.percent}%`}
          />
          <Text style={styles.targetCaption}>
            {formatCurrency(target.current)} / {formatCurrency(target.target)} ·{" "}
            {target.reached ? "Target reached" : `${formatCurrency(target.remaining)} to go`}
          </Text>
        </View>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          onPress={() => setUpdateTarget(investment)}
          style={({ pressed }) => [styles.actionBtn, pressed && styles.cardPressed]}
          hitSlop={6}
        >
          <Ionicons name="trending-up-outline" size={16} color={colors.foreground} />
          <Text style={styles.actionLabel}>Update value</Text>
        </Pressable>
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/investment-movements",
              params: { investmentId: investment.id, investmentName: investment.name },
            })
          }
          style={({ pressed }) => [styles.actionBtn, pressed && styles.cardPressed]}
          hitSlop={6}
        >
          <Ionicons name="swap-vertical-outline" size={16} color={colors.foreground} />
          <Text style={styles.actionLabel}>Movements</Text>
        </Pressable>
        <Pressable
          onPress={togglePlanned}
          style={({ pressed }) => [styles.actionBtn, pressed && styles.cardPressed]}
          hitSlop={6}
          accessibilityLabel={investment.isPlanned ? "Mark as active" : "Mark as planned"}
        >
          <Ionicons
            name={investment.isPlanned ? "checkmark-circle-outline" : "time-outline"}
            size={16}
            color={colors.foreground}
          />
          <Text style={styles.actionLabel}>{investment.isPlanned ? "Activate" : "Plan"}</Text>
        </Pressable>
      </View>

      <UpdateValueModal target={updateTarget} onClose={() => setUpdateTarget(null)} />
    </Card>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: { gap: spacing.md },
    cardTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
    cardBody: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.md,
    },
    cardPressed: { opacity: 0.7 },
    editBtn: {
      paddingLeft: spacing.sm,
      borderLeftWidth: StyleSheet.hairlineWidth,
      borderLeftColor: colors.border,
      alignSelf: "stretch",
      justifyContent: "center",
    },
    cardMain: { flex: 1, gap: spacing.sm },
    metaRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
    name: { fontSize: 15, fontWeight: "600", color: colors.foreground },
    amount: { fontSize: 16 },
    returnPct: { fontSize: 13, fontWeight: "700" },
    xirr: { fontSize: 12, color: colors.mutedForeground },
    stale: { fontSize: 12, color: colors.expense },
    targetBlock: { gap: spacing.xs },
    targetCaption: { fontSize: 12, color: colors.mutedForeground },
    actions: {
      flexDirection: "row",
      gap: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      paddingTop: spacing.md,
    },
    actionBtn: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
    actionLabel: { fontSize: 13, color: colors.foreground, fontWeight: "600" },
  });
