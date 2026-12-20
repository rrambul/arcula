import { Ionicons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { formatCurrency } from "@arcula/shared-utils";

import {
  useDeleteInstallmentPurchase,
  useInstallmentPurchases,
  type InstallmentPurchaseWithDetails,
} from "@/api/use-finances";
import { StatTile } from "@/components/charts";
import { Fab } from "@/components/fab";
import { ScreenHeader } from "@/components/screen-header";
import { Badge, Card, Money, ProgressBar, Screen, Segmented, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { confirmDelete } from "@/lib/confirm-delete";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useMutationErrorAlert } from "@/lib/mutation-error";

type StatusFilter = "all" | "active" | "completed" | "planned";

const FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
  { value: "planned", label: "Planned" },
];

/** Money actually owed. A purchase still being weighed up isn't a commitment. */
function isActive(p: InstallmentPurchaseWithDetails): boolean {
  return !p.isPlanned && p.paidCount < p.numInstallments;
}

function remainingAmount(p: InstallmentPurchaseWithDetails): number {
  if (p.numInstallments <= 0) return 0;
  return p.totalAmount * (1 - p.paidCount / p.numInstallments);
}

function installmentAmount(p: InstallmentPurchaseWithDetails): number {
  if (p.numInstallments <= 0) return 0;
  return p.totalAmount / p.numInstallments;
}

export default function InstallmentsScreen() {
  const { session } = useAuth();
  const { data, isLoading, error, refetch, isRefetching } = useInstallmentPurchases();
  const { colors, styles } = useThemedStyles(makeStyles);
  const [filter, setFilter] = useState<StatusFilter>("all");

  const purchases = useMemo(() => data ?? [], [data]);

  const active = useMemo(() => purchases.filter(isActive), [purchases]);
  const stats = useMemo(
    () => ({
      activeCount: active.length,
      remaining: active.reduce((sum, p) => sum + remainingAmount(p), 0),
      // One parcela of every active purchase: what the user pays each month.
      perMonth: active.reduce((sum, p) => sum + installmentAmount(p), 0),
    }),
    [active],
  );

  const visible = useMemo(() => {
    if (filter === "active") return purchases.filter(isActive);
    if (filter === "completed")
      return purchases.filter((p) => !p.isPlanned && p.paidCount >= p.numInstallments);
    if (filter === "planned") return purchases.filter((p) => p.isPlanned);
    return purchases;
  }, [purchases, filter]);

  if (!session) return <Redirect href="/sign-in" />;

  return (
    <Screen>
      <ScreenHeader title="Installments" />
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
            <Text style={styles.muted}>Couldn&apos;t load installments. Pull down to retry.</Text>
          </Card>
        ) : purchases.length === 0 ? (
          <Card>
            <Text style={styles.muted}>No installment purchases yet. Tap + to add one.</Text>
          </Card>
        ) : (
          <>
            <View style={styles.statRow}>
              <StatTile label="Active" value={String(stats.activeCount)} />
              <StatTile label="Remaining" value={formatCurrency(stats.remaining)} tone="expense" />
              <StatTile label="Per month" value={formatCurrency(stats.perMonth)} />
            </View>
            <Segmented options={FILTER_OPTIONS} value={filter} onChange={setFilter} />
            {visible.length === 0 ? (
              <Card>
                <Text style={styles.muted}>No installments match this filter.</Text>
              </Card>
            ) : (
              visible.map((p) => <PurchaseCard key={p.id} purchase={p} />)
            )}
          </>
        )}
      </ScrollView>
      <Fab label="Add installment" onPress={() => router.push("/new-installment")} />
    </Screen>
  );
}

function PurchaseCard({ purchase }: { purchase: InstallmentPurchaseWithDetails }) {
  const alertError = useMutationErrorAlert();
  const { colors, styles } = useThemedStyles(makeStyles);
  const remove = useDeleteInstallmentPurchase();

  const progress =
    purchase.numInstallments > 0 ? (purchase.paidCount / purchase.numInstallments) * 100 : 0;
  const perInstallment = installmentAmount(purchase);
  const remaining = remainingAmount(purchase);

  function onOpen() {
    router.push({ pathname: "/installment-detail", params: { id: purchase.id } });
  }

  function onDelete() {
    confirmDelete({
      title: "Delete installment",
      message: "This removes its remaining transactions. This can't be undone.",
      onConfirm: () => {
        // mutate, not an un-awaited mutateAsync: a failed request is handled by
        // the mutation instead of surfacing as an unhandled rejection.
        remove.mutate(purchase.id, { onError: alertError });
      },
    });
  }

  return (
    <Pressable onPress={onOpen} accessibilityLabel={`Open ${purchase.title}`}>
      <Card style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={styles.title} numberOfLines={1}>
            {purchase.title}
          </Text>
          {purchase.isPlanned && <Badge label="Not bought yet" color={colors.mutedForeground} />}
          <Pressable
            onPress={onDelete}
            disabled={remove.isPending}
            hitSlop={8}
            accessibilityLabel="Delete installment"
          >
            <Ionicons name="trash-outline" size={18} color={colors.destructive} />
          </Pressable>
        </View>
        <Money value={purchase.totalAmount} />
        <Text style={styles.muted}>
          {purchase.paidCount}/{purchase.numInstallments} paid
        </Text>
        <ProgressBar value={progress} reached={purchase.paidCount >= purchase.numInstallments} />
        <View style={styles.metaRow}>
          <Text style={styles.muted}>{formatCurrency(perInstallment)}/mo</Text>
          <Text style={styles.muted}>{formatCurrency(remaining)} left</Text>
        </View>
      </Card>
    </Pressable>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: { padding: spacing.lg, gap: spacing.lg },
    muted: { fontSize: 13, color: colors.mutedForeground },
    statRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
    card: { gap: spacing.sm },
    cardHead: { flexDirection: "row", alignItems: "center", gap: spacing.md },
    title: { flex: 1, fontSize: 16, fontWeight: "700", color: colors.foreground },
    metaRow: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm },
  });
