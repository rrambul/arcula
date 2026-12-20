import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { TransactionType } from "@arcula/shared-types";
import type { Transaction } from "@arcula/shared-types";
import { formatDate } from "@arcula/shared-utils";

import { Badge, Money } from "@/components/ui";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { isRealized } from "@/lib/transaction-filters";

function statusColor(status: string, colors: ThemeColors): string {
  switch (status) {
    case "PAID":
    case "RECEIVED":
      return colors.income;
    case "OVERDUE":
      return colors.destructive;
    default:
      return colors.mutedForeground;
  }
}

/** One transaction in the month list: title, date · category, status, amount and the mark-paid shortcut. */
export function TransactionRow({
  item,
  category,
  onPress,
  onMarkRealized,
}: {
  item: Transaction;
  category?: string;
  onPress: () => void;
  onMarkRealized: () => void;
}) {
  const { colors, styles } = useThemedStyles(makeStyles);
  const isExpense = item.type === TransactionType.EXPENSE;
  // A planned purchase's parcelas can't be paid until the purchase is confirmed.
  const canRealize = !isRealized(item.status) && !item.installmentIsPlanned;
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      onPress={onPress}
    >
      <View style={styles.rowMain}>
        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        <View style={styles.metaRow}>
          <Text style={styles.meta}>{formatDate(new Date(item.date))}</Text>
          {category ? <Text style={styles.meta}>· {category}</Text> : null}
          <Badge label={item.status} color={statusColor(item.status, colors)} />
        </View>
      </View>
      <Money value={item.amount} tone={isExpense ? "expense" : "income"} style={styles.amount} />
      {canRealize ? (
        <Pressable
          onPress={onMarkRealized}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={isExpense ? "Mark paid" : "Mark received"}
          style={({ pressed }) => [styles.markButton, pressed && styles.rowPressed]}
        >
          <Ionicons name="checkmark-circle-outline" size={22} color={colors.income} />
        </Pressable>
      ) : (
        <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
      )}
    </Pressable>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: spacing.md,
      gap: spacing.md,
    },
    rowPressed: { opacity: 0.6 },
    rowMain: { flex: 1, gap: 4 },
    title: { fontSize: 15, fontWeight: "600", color: colors.foreground },
    metaRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
    meta: { fontSize: 12, color: colors.mutedForeground },
    amount: { fontSize: 15 },
    markButton: { padding: 2 },
  });
