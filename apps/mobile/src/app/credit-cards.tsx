import { Redirect, router } from "expo-router";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import type { CreditCard } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";

import { useCreditCards } from "@/api/use-finances";
import { Fab } from "@/components/fab";
import { ScreenHeader } from "@/components/screen-header";
import { Card, Screen, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

export default function CreditCardsScreen() {
  const { session } = useAuth();
  const { data, isLoading, error, refetch, isRefetching } = useCreditCards();
  const { colors, styles } = useThemedStyles(makeStyles);

  if (!session) return <Redirect href="/sign-in" />;

  return (
    <Screen>
      <ScreenHeader title="Credit cards" />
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
            <Text style={styles.muted}>Couldn&apos;t load your cards. Pull down to retry.</Text>
          </Card>
        ) : (data ?? []).length === 0 ? (
          <Card>
            <Text style={styles.muted}>No credit cards yet.</Text>
          </Card>
        ) : (
          (data ?? []).map((card) => <CreditCardItem key={card.id} card={card} />)
        )}
      </ScrollView>
      <Fab label="Add card" onPress={() => router.push("/new-credit-card")} />
    </Screen>
  );
}

function CreditCardItem({ card }: { card: CreditCard }) {
  const { colors, styles } = useThemedStyles(makeStyles);
  const accent = card.color ?? colors.primary;
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/new-credit-card", params: { id: card.id } })}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Card style={styles.card}>
        <View style={[styles.stripe, { backgroundColor: accent }]} />
        <View style={styles.cardBody}>
          <View style={styles.cardHeader}>
            <Text style={styles.name} numberOfLines={1}>
              {card.name}
            </Text>
            {card.brand ? <Text style={styles.brand}>{card.brand}</Text> : null}
          </View>
          <Text style={styles.limit}>{formatCurrency(card.creditLimit)} limit</Text>
          <Text style={styles.meta}>
            Closes day {card.closingDay} · Due day {card.dueDay}
          </Text>
        </View>
      </Card>
    </Pressable>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: { padding: spacing.lg, gap: spacing.lg },
    muted: { fontSize: 13, color: colors.mutedForeground },
    pressed: { opacity: 0.7 },
    card: { flexDirection: "row", padding: 0, overflow: "hidden", gap: 0 },
    stripe: { width: 6 },
    cardBody: { flex: 1, padding: spacing.lg, gap: spacing.xs },
    cardHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    name: { fontSize: 17, fontWeight: "700", color: colors.foreground, flex: 1 },
    brand: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.mutedForeground,
      textTransform: "uppercase",
    },
    limit: { fontSize: 15, fontWeight: "600", color: colors.foreground },
    meta: { fontSize: 13, color: colors.mutedForeground },
  });
