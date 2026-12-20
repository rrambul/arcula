import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { FundContribution } from "@arcula/shared-types";
import { formatDate } from "@arcula/shared-utils";

import { useDeleteFund, useUpdateFund } from "@/api/use-finances";
import { Badge, Card, Money, Muted, TextField } from "@/components/ui";
import { confirmDelete } from "@/lib/confirm-delete";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useMutationErrorAlert } from "@/lib/mutation-error";

/**
 * One contribution: its name and date with the amount, a planned toggle and
 * a delete, or, while editing, just an amount input under its name.
 */
export function ContributionRow({
  contribution,
  editing,
  editValue,
  onChangeAmount,
}: {
  contribution: FundContribution;
  editing: boolean;
  editValue: string;
  onChangeAmount: (value: string) => void;
}) {
  const alertError = useMutationErrorAlert();
  const { colors, styles } = useThemedStyles(makeStyles);
  const updateFund = useUpdateFund();
  const deleteFund = useDeleteFund();

  function onToggle() {
    updateFund.mutate(
      { id: contribution.id, input: { isPlanned: !contribution.isPlanned } },
      { onError: alertError },
    );
  }

  function onDelete() {
    confirmDelete({
      title: "Delete contribution",
      message: "This can't be undone.",
      onConfirm: () => {
        // mutate, not an un-awaited mutateAsync: a failed request is handled by
        // the mutation instead of surfacing as an unhandled rejection.
        deleteFund.mutate(contribution.id, { onError: alertError });
      },
    });
  }

  if (editing) {
    return (
      <Card style={styles.row}>
        <View style={styles.rowMain}>
          <TextField
            label={contribution.description || contribution.name}
            value={editValue}
            onChangeText={onChangeAmount}
            keyboardType="decimal-pad"
            inputMode="decimal"
            placeholder="0.00"
          />
        </View>
      </Card>
    );
  }

  return (
    <Card style={styles.row}>
      <View style={styles.rowMain}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>
            {contribution.description || contribution.name}
          </Text>
          {contribution.isPlanned ? <Badge label="Planned" color={colors.mutedForeground} /> : null}
        </View>
        <Muted>{formatDate(new Date(contribution.date))}</Muted>
      </View>
      <View style={styles.rowSide}>
        <Money value={contribution.amount} tone="income" />
        <View style={styles.actions}>
          <Pressable
            onPress={onToggle}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={
              contribution.isPlanned
                ? "Mark contribution as active"
                : "Mark contribution as planned"
            }
          >
            <Ionicons
              name={contribution.isPlanned ? "checkmark-circle-outline" : "time-outline"}
              size={20}
              color={colors.primary}
            />
          </Pressable>
          <Pressable
            onPress={onDelete}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Delete contribution"
          >
            <Ionicons name="trash-outline" size={20} color={colors.destructive} />
          </Pressable>
        </View>
      </View>
    </Card>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.md,
    },
    rowMain: { flex: 1, gap: spacing.xs },
    titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
    name: { fontSize: 16, fontWeight: "700", color: colors.foreground },
    rowSide: { alignItems: "flex-end", gap: spacing.xs },
    actions: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
    iconBtn: { padding: 2 },
    pressed: { opacity: 0.6 },
  });
