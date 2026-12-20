import { useMemo } from "react";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { TransactionStatus, TransactionType } from "@arcula/shared-types";
import type { Transaction } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";

import {
  useCategories,
  useCreditCards,
  useMarkTransactionsPaid,
  useMonthlySummary,
  useTransactions,
  useUpdateTransaction,
} from "@/api/use-finances";
import { Fab } from "@/components/fab";
import { ChipSelect } from "@/components/forms";
import { MonthSwitcher } from "@/components/month-switcher";
import { statusFor } from "@/components/new-transaction/transaction-form";
import { TransactionRow } from "@/components/transactions/transaction-row";
import { Card, Money, Screen, Segmented, Spinner, useTabBarSpace } from "@/components/ui";
import { useMonth } from "@/lib/month";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import {
  DEFAULT_TRANSACTION_FILTERS,
  filterTransactions,
  type TypeFilter,
  unpaidOnCard,
} from "@/lib/transaction-filters";
import { useFormFields } from "@/lib/use-form-fields";
import { useMutationErrorAlert } from "@/lib/mutation-error";

const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: TransactionType.EXPENSE, label: "Expenses" },
  { value: TransactionType.RECEIVABLE, label: "Income" },
];

const STATUS_OPTIONS: { value: TransactionStatus; label: string }[] = [
  { value: TransactionStatus.PLANNED, label: "Planned" },
  { value: TransactionStatus.PAID, label: "Paid" },
  { value: TransactionStatus.RECEIVED, label: "Received" },
  { value: TransactionStatus.OVERDUE, label: "Overdue" },
];

export default function TransactionsScreen() {
  const alertError = useMutationErrorAlert();
  const { month } = useMonth();
  const { data, isLoading, error, refetch, isRefetching } = useTransactions(month);
  const { data: categories } = useCategories();
  const { data: cards } = useCreditCards();
  const { data: summary } = useMonthlySummary(month);
  const updateTransaction = useUpdateTransaction();
  const markPaid = useMarkTransactionsPaid();
  const { colors, styles } = useThemedStyles(makeStyles);
  const tabBarSpace = useTabBarSpace();

  // The type, search, status and card filters, as one object.
  const { form: filters, setField: setFilter } = useFormFields(() => DEFAULT_TRANSACTION_FILTERS);

  const categoryName = useMemo(() => {
    const map = new Map<string, string>();
    categories?.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [categories]);

  const filtered = useMemo(() => filterTransactions(data ?? [], filters), [data, filters]);

  // Every still-unpaid charge on the selected card this month — the bill to pay.
  const cardUnpaid = useMemo(
    () => unpaidOnCard(data ?? [], filters.creditCardId),
    [data, filters.creditCardId],
  );

  function markRealized(item: Transaction) {
    updateTransaction.mutate(
      { id: item.id, input: { status: statusFor(item.type, true) } },
      { onError: alertError },
    );
  }

  function markCardPaid() {
    if (cardUnpaid.length === 0) return;
    const cardName = cards?.find((c) => c.id === filters.creditCardId)?.name ?? "this card";
    Alert.alert(
      "Mark card as paid",
      `Mark ${cardUnpaid.length} transaction${cardUnpaid.length === 1 ? "" : "s"} on ${cardName} as paid?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Mark paid",
          onPress: () =>
            markPaid.mutate(
              cardUnpaid.map((t) => ({ id: t.id, status: statusFor(t.type, true) })),
              { onError: alertError },
            ),
        },
      ],
    );
  }

  const cardOptions = (cards ?? []).map((c) => ({ value: c.id, label: c.name }));
  const cardUnpaidTotal = cardUnpaid.reduce((sum, t) => sum + t.amount, 0);

  const header = (
    <View style={styles.headerControls}>
      {summary ? (
        <View style={styles.summaryRow}>
          <Card style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Income</Text>
            <Money value={summary.totalIncome} tone="income" style={styles.summaryValue} />
          </Card>
          <Card style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Expenses</Text>
            <Money value={summary.totalExpenses} tone="expense" style={styles.summaryValue} />
          </Card>
          <Card style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Balance</Text>
            <Money
              value={summary.balance}
              tone={summary.balance >= 0 ? "income" : "expense"}
              style={styles.summaryValue}
            />
          </Card>
        </View>
      ) : null}

      <Segmented
        options={TYPE_OPTIONS}
        value={filters.type}
        onChange={(v) => setFilter("type", v)}
      />

      <TextInput
        value={filters.search}
        onChangeText={(v) => setFilter("search", v)}
        placeholder="Search by title"
        placeholderTextColor={colors.mutedForeground}
        autoCapitalize="none"
        accessibilityLabel="Search transactions"
        style={styles.search}
      />

      <ChipSelect
        label="Status"
        value={filters.status}
        options={STATUS_OPTIONS}
        onChange={(v) => setFilter("status", v)}
        allowNone
        noneLabel="All"
      />

      {cardOptions.length > 0 ? (
        <ChipSelect
          label="Card"
          value={filters.creditCardId}
          options={cardOptions}
          onChange={(v) => setFilter("creditCardId", v)}
          allowNone
          noneLabel="All cards"
        />
      ) : null}

      {filters.creditCardId !== null && cardUnpaid.length > 0 ? (
        <Pressable
          onPress={markCardPaid}
          disabled={markPaid.isPending}
          accessibilityRole="button"
          style={({ pressed }) => [styles.payButton, pressed && styles.rowPressed]}
        >
          <Ionicons name="checkmark-done" size={18} color={colors.primaryForeground} />
          <Text style={styles.payButtonText}>
            Mark {cardUnpaid.length} as paid · {formatCurrency(cardUnpaidTotal)}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );

  return (
    <Screen>
      <View style={styles.header}>
        <MonthSwitcher />
      </View>

      {isLoading ? (
        <Spinner />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(t) => t.id}
          contentContainerStyle={[styles.list, { paddingBottom: tabBarSpace + spacing.lg }]}
          ListHeaderComponent={header}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.primary}
            />
          }
          renderItem={({ item }) => (
            <TransactionRow
              item={item}
              category={categoryName.get(item.categoryId)}
              onPress={() =>
                router.push({ pathname: "/new-transaction", params: { id: item.id, month } })
              }
              onMarkRealized={() => markRealized(item)}
            />
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {error
                ? "Couldn't load transactions. Pull down to retry."
                : "No transactions this month. Tap + to add one."}
            </Text>
          }
        />
      )}
      <Fab label="Add transaction" onPress={() => router.push("/new-transaction")} />
    </Screen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md },
    headerControls: { gap: spacing.md, paddingBottom: spacing.md },
    summaryRow: { flexDirection: "row", gap: spacing.sm },
    summaryCard: { flex: 1, gap: spacing.xs, padding: spacing.md },
    summaryLabel: { fontSize: 12, color: colors.mutedForeground },
    summaryValue: { fontSize: 15 },
    search: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: spacing.lg,
      paddingVertical: 12,
      fontSize: 15,
      color: colors.foreground,
      backgroundColor: colors.card,
    },
    list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, flexGrow: 1 },
    separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
    rowPressed: { opacity: 0.6 },
    payButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.sm,
      backgroundColor: colors.primary,
      borderRadius: 10,
      paddingVertical: 12,
    },
    payButtonText: { color: colors.primaryForeground, fontWeight: "700", fontSize: 14 },
    empty: {
      textAlign: "center",
      color: colors.mutedForeground,
      marginTop: spacing.xl * 2,
      fontSize: 14,
    },
  });
