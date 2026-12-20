import { useEffect } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, Tabs } from "expo-router";
import { useQuickActionRouting } from "expo-quick-actions/router";
import { localeForCurrency, setCurrencyConfig } from "@arcula/shared-utils";

import {
  useCreditCards,
  useFunds,
  useMonthlySummary,
  useProfile,
  useTransactions,
} from "@/api/use-finances";
import { BiometricGate } from "@/components/biometric-gate";
import { Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useMonth } from "@/lib/month";
import { getNotificationsEnabled, syncReminders } from "@/lib/notifications";
import { registerQuickActions } from "@/lib/quick-actions";
import {
  selectBillReminders,
  selectBudgetAlerts,
  selectBudgetWarnings,
  selectCardReminders,
  selectGoalReminders,
  selectIncomeReminders,
  selectMonthlyDigest,
  selectSpendingAlerts,
} from "@/lib/reminders";
import { useThemeColors } from "@/lib/theme-context";

export default function AppLayout() {
  const { session, loading } = useAuth();
  const { data: profile, isLoading: profileLoading } = useProfile();
  const colors = useThemeColors();

  // Route home-screen quick actions (params.href) — must run in a sub-layout.
  useQuickActionRouting();
  useEffect(() => {
    void registerQuickActions();
  }, []);

  if (loading) return <Spinner />;
  if (!session) return <Redirect href="/sign-in" />;
  // First-run users (auto-provisioned profile without onboardedAt) get the wizard.
  if (profileLoading) return <Spinner />;
  if (profile && !profile.onboardedAt) return <Redirect href="/onboarding" />;

  return (
    <BiometricGate>
      <CurrencyConfig />
      <NotificationsSync />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.mutedForeground,
          tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Dashboard",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="pie-chart" color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="transactions"
          options={{
            title: "Transactions",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="swap-vertical" color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="funds"
          options={{
            title: "Goals",
            tabBarIcon: ({ color, size }) => <Ionicons name="wallet" color={color} size={size} />,
          }}
        />
        <Tabs.Screen
          name="investments"
          options={{
            title: "Investments",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="trending-up" color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="more"
          options={{
            title: "More",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="ellipsis-horizontal" color={color} size={size} />
            ),
          }}
        />
      </Tabs>
    </BiometricGate>
  );
}

/** Applies the user's currency/locale to the shared formatter once the profile loads. */
function CurrencyConfig() {
  const { data } = useProfile();
  useEffect(() => {
    if (data?.currency) {
      setCurrencyConfig({ currency: data.currency, locale: localeForCurrency(data.currency) });
    }
  }, [data?.currency]);
  return null;
}

/** Reschedules local bill/budget reminders from the current month's data when enabled. */
function NotificationsSync() {
  const { month } = useMonth();
  const { data: transactions } = useTransactions(month);
  const { data: summary } = useMonthlySummary(month);
  const { data: funds } = useFunds();
  const { data: cards } = useCreditCards();
  useEffect(() => {
    void (async () => {
      if (!(await getNotificationsEnabled())) return;
      const budgets = summary?.budgetGroupSummary ?? [];
      await syncReminders([
        ...selectBillReminders(transactions ?? []),
        ...selectIncomeReminders(transactions ?? []),
        ...selectBudgetAlerts(budgets),
        ...selectBudgetWarnings(budgets),
        ...selectGoalReminders(funds ?? []),
        ...selectCardReminders(cards ?? []),
        ...selectSpendingAlerts(summary),
        ...selectMonthlyDigest(summary),
      ]);
    })();
  }, [transactions, summary, funds, cards]);
  return null;
}
