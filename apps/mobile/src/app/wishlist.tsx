import { Ionicons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { formatCurrency, formatDate } from "@arcula/shared-utils";
import type { PurchaseWishlistItem } from "@arcula/shared-types";

import {
  useDeleteWishlistItem,
  usePurchaseWishlist,
  useReorderWishlist,
  useUpdateWishlistItem,
} from "@/api/use-finances";
import { Fab } from "@/components/fab";
import { ScreenHeader } from "@/components/screen-header";
import { Badge, Card, Screen, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { confirmDelete } from "@/lib/confirm-delete";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { useMutationErrorAlert } from "@/lib/mutation-error";
import { wishlistPaymentLabel } from "@/lib/wishlist-payment";

const TIER_LABEL: Record<string, string> = {
  ESSENTIAL: "Essentials",
  QUALITY_OF_LIFE: "Quality of life",
  LUXURY: "Luxury",
};
const TIER_COLOR: Record<string, string> = {
  ESSENTIAL: "#14b8a6",
  QUALITY_OF_LIFE: "#f59e0b",
  LUXURY: "#8b5cf6",
};

export default function WishlistScreen() {
  const alertError = useMutationErrorAlert();
  const { session } = useAuth();
  const { data, isLoading, error, refetch, isRefetching } = usePurchaseWishlist();
  const reorder = useReorderWishlist();
  const { colors, styles } = useThemedStyles(makeStyles);
  const [showPurchased, setShowPurchased] = useState(false);

  if (!session) return <Redirect href="/sign-in" />;

  const items = data ?? [];
  const active = items.filter((item) => !item.purchased);
  const purchased = items.filter((item) => item.purchased);

  function move(index: number, direction: -1 | 1) {
    const next = [...active];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(target, 0, moved);
    // Send every item id (reordered actives + purchased) so the backend keeps a
    // consistent global ordering — sending only actives would leave purchased
    // items with stale positions that interleave on refetch.
    reorder.mutate(
      [...next, ...purchased].map((item) => item.id),
      { onError: alertError },
    );
  }

  return (
    <Screen>
      <ScreenHeader title="Wishlist" />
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
            <Text style={styles.muted}>Couldn&apos;t load your wishlist. Pull down to retry.</Text>
          </Card>
        ) : items.length === 0 ? (
          <Card>
            <Text style={styles.muted}>No items yet. Tap + to add one.</Text>
          </Card>
        ) : (
          <>
            {active.length === 0 ? (
              <Card>
                <Text style={styles.muted}>Nothing planned. Tap + to add an item.</Text>
              </Card>
            ) : (
              active.map((item, index) => (
                <WishlistRow
                  key={item.id}
                  item={item}
                  canMoveUp={index > 0}
                  canMoveDown={index < active.length - 1}
                  onMoveUp={() => move(index, -1)}
                  onMoveDown={() => move(index, 1)}
                  reordering={reorder.isPending}
                />
              ))
            )}

            {purchased.length > 0 ? (
              <View style={styles.purchasedSection}>
                <Pressable
                  onPress={() => setShowPurchased((prev) => !prev)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPurchased ? "Hide purchased items" : "Show purchased items"
                  }
                  style={({ pressed }) => [styles.purchasedHeader, pressed && styles.pressed]}
                >
                  <Ionicons
                    name={showPurchased ? "chevron-down" : "chevron-forward"}
                    size={18}
                    color={colors.mutedForeground}
                  />
                  <Text style={styles.purchasedTitle}>Purchased ({purchased.length})</Text>
                </Pressable>
                {showPurchased
                  ? purchased.map((item) => <PurchasedRow key={item.id} item={item} />)
                  : null}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
      <Fab label="Add item" onPress={() => router.push("/new-wishlist-item")} />
    </Screen>
  );
}

function WishlistRow({
  item,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
  reordering,
}: {
  item: PurchaseWishlistItem;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  reordering: boolean;
}) {
  const alertError = useMutationErrorAlert();
  const { colors, styles } = useThemedStyles(makeStyles);
  const update = useUpdateWishlistItem();
  const remove = useDeleteWishlistItem();
  const paymentLabel = wishlistPaymentLabel(item);

  function toggle() {
    // mutate, not an un-awaited mutateAsync: a failed request is handled by
    // the mutation instead of surfacing as an unhandled rejection.
    update.mutate({ id: item.id, input: { purchased: !item.purchased } }, { onError: alertError });
  }

  function onDelete() {
    confirmDelete({
      title: "Delete item",
      message: "This can't be undone.",
      onConfirm: () => {
        // mutate, not an un-awaited mutateAsync: a failed request is handled by
        // the mutation instead of surfacing as an unhandled rejection.
        remove.mutate(item.id, { onError: alertError });
      },
    });
  }

  return (
    <Card style={styles.itemCard}>
      <View style={styles.reorderCol}>
        <Pressable
          onPress={onMoveUp}
          disabled={!canMoveUp || reordering}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Move ${item.title} up`}
        >
          <Ionicons
            name="chevron-up"
            size={18}
            color={canMoveUp ? colors.mutedForeground : colors.border}
          />
        </Pressable>
        <Pressable
          onPress={onMoveDown}
          disabled={!canMoveDown || reordering}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Move ${item.title} down`}
        >
          <Ionicons
            name="chevron-down"
            size={18}
            color={canMoveDown ? colors.mutedForeground : colors.border}
          />
        </Pressable>
      </View>
      <Pressable
        onPress={toggle}
        disabled={update.isPending}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={item.purchased ? "Mark as not purchased" : "Mark as purchased"}
      >
        <Ionicons
          name={item.purchased ? "checkmark-circle" : "ellipse-outline"}
          size={26}
          color={item.purchased ? colors.income : colors.mutedForeground}
        />
      </Pressable>
      <Pressable
        onPress={() => router.push({ pathname: "/new-wishlist-item", params: { id: item.id } })}
        style={({ pressed }) => [styles.body, pressed && styles.pressed]}
      >
        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        <View style={styles.metaRow}>
          <Badge
            label={TIER_LABEL[item.tier] ?? "Essentials"}
            color={TIER_COLOR[item.tier] ?? "#14b8a6"}
          />
          <Badge label={item.category === "SHORT_TERM" ? "Short term" : "Long term"} />
          {item.fundId ? <Badge label="Goal" color={colors.income} /> : null}
          <Text style={styles.meta}>{formatDate(new Date(item.plannedDate))}</Text>
          {paymentLabel ? <Text style={styles.meta}>{paymentLabel}</Text> : null}
        </View>
      </Pressable>
      <Text style={styles.price}>{formatCurrency(item.price)}</Text>
      <Pressable
        onPress={onDelete}
        disabled={remove.isPending}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Delete ${item.title}`}
      >
        <Ionicons name="trash-outline" size={20} color={colors.expense} />
      </Pressable>
    </Card>
  );
}

function PurchasedRow({ item }: { item: PurchaseWishlistItem }) {
  const alertError = useMutationErrorAlert();
  const { colors, styles } = useThemedStyles(makeStyles);
  const update = useUpdateWishlistItem();

  function undo() {
    update.mutate({ id: item.id, input: { purchased: false } }, { onError: alertError });
  }

  return (
    <Card style={styles.itemCard}>
      <Ionicons name="checkmark-circle" size={22} color={colors.income} />
      <View style={styles.body}>
        <Text style={[styles.title, styles.titlePurchased]} numberOfLines={1}>
          {item.title}
        </Text>
        <View style={styles.metaRow}>
          <Badge
            label={TIER_LABEL[item.tier] ?? "Essentials"}
            color={TIER_COLOR[item.tier] ?? "#14b8a6"}
          />
          <Badge label={item.category === "SHORT_TERM" ? "Short term" : "Long term"} />
          {item.fundId ? <Badge label="Goal" color={colors.income} /> : null}
          <Text style={styles.meta}>{formatDate(new Date(item.plannedDate))}</Text>
        </View>
      </View>
      <Text style={styles.price}>{formatCurrency(item.price)}</Text>
      <Pressable
        onPress={undo}
        disabled={update.isPending}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Undo purchase of ${item.title}`}
      >
        <Text style={styles.undo}>Undo</Text>
      </Pressable>
    </Card>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: { padding: spacing.lg, gap: spacing.md },
    muted: { fontSize: 13, color: colors.mutedForeground },
    itemCard: { flexDirection: "row", alignItems: "center", gap: spacing.md },
    reorderCol: { alignItems: "center", justifyContent: "center" },
    body: { flex: 1, gap: spacing.xs },
    pressed: { opacity: 0.7 },
    title: { fontSize: 15, fontWeight: "600", color: colors.foreground },
    titlePurchased: { textDecorationLine: "line-through", color: colors.mutedForeground },
    metaRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
    meta: { fontSize: 12, color: colors.mutedForeground },
    price: { fontSize: 15, fontWeight: "700", color: colors.foreground },
    undo: { fontSize: 13, fontWeight: "600", color: colors.primary },
    purchasedSection: { gap: spacing.md },
    purchasedHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
    purchasedTitle: { fontSize: 13, fontWeight: "600", color: colors.mutedForeground },
  });
