import { Redirect } from "expo-router";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { Ionicons } from "@expo/vector-icons";

import { useCreditCards, useFunds, useMonthlySummary, useTransactions } from "@/api/use-finances";
import { MonthSwitcher } from "@/components/month-switcher";
import { ScreenHeader } from "@/components/screen-header";
import { Button, Card, Center, Muted, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useMonth } from "@/lib/month";
import { useDismissedReminders } from "@/lib/prefs";
import {
  selectBillReminders,
  selectBudgetAlerts,
  selectBudgetWarnings,
  selectCardReminders,
  selectGoalReminders,
  selectIncomeReminders,
  selectMonthlyDigest,
  selectSpendingAlerts,
  type Reminder,
} from "@/lib/reminders";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

export default function NotificationsScreen() {
  const { session } = useAuth();
  const { month } = useMonth();
  const { colors, styles } = useThemedStyles(makeStyles);

  const transactionsQuery = useTransactions(month);
  const summaryQuery = useMonthlySummary(month);
  const fundsQuery = useFunds();
  const cardsQuery = useCreditCards();

  const { isDismissed, dismiss, dismissAll } = useDismissedReminders();

  if (!session) return <Redirect href="/sign-in" />;

  const transactions = transactionsQuery.data ?? [];
  const summary = summaryQuery.data;
  const funds = fundsQuery.data ?? [];
  const cards = cardsQuery.data ?? [];
  const budgetGroups = summary?.budgetGroupSummary ?? [];

  const isRefetching =
    transactionsQuery.isRefetching ||
    summaryQuery.isRefetching ||
    fundsQuery.isRefetching ||
    cardsQuery.isRefetching;

  const refetch = () => {
    void transactionsQuery.refetch();
    void summaryQuery.refetch();
    void fundsQuery.refetch();
    void cardsQuery.refetch();
  };

  const reminders: Reminder[] = [
    ...selectBillReminders(transactions),
    ...selectIncomeReminders(transactions),
    ...selectBudgetAlerts(budgetGroups),
    ...selectBudgetWarnings(budgetGroups),
    ...selectGoalReminders(funds),
    ...selectCardReminders(cards),
    ...selectSpendingAlerts(summary),
    ...selectMonthlyDigest(summary),
  ];

  const visible = reminders.filter((r) => !isDismissed(r.id));
  const visibleIds = visible.map((r) => r.id);

  return (
    <Screen>
      <ScreenHeader title="Notifications" />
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
        {visible.length > 0 ? (
          <Button label="Dismiss all" variant="ghost" onPress={() => dismissAll(visibleIds)} />
        ) : null}

        {visible.length === 0 ? (
          <Center>
            <Muted>You&apos;re all caught up.</Muted>
          </Center>
        ) : (
          visible.map((reminder) => (
            <Card key={reminder.id} style={styles.row}>
              <View style={styles.rowBody}>
                <Text style={styles.title}>{reminder.title}</Text>
                <Muted>{reminder.body}</Muted>
              </View>
              <Pressable
                onPress={() => dismiss(reminder.id)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`Dismiss ${reminder.title}`}
                style={styles.dismiss}
              >
                <Ionicons name="close" size={20} color={colors.mutedForeground} />
              </Pressable>
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    switcher: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
    content: { padding: spacing.lg, gap: spacing.md },
    row: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
    rowBody: { flex: 1, gap: spacing.xs },
    title: { fontSize: 15, fontWeight: "700", color: colors.foreground },
    dismiss: { width: 28, height: 28, alignItems: "center", justifyContent: "center" },
  });
