import { useMemo, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import {
  useCategories,
  useCreditCards,
  useFunds,
  useInvestments,
  usePurchaseWishlist,
} from "@/api/use-finances";
import { ScreenHeader } from "@/components/screen-header";
import { Card, Muted, Screen, SectionLabel, TextField } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

type ResultRow = { id: string; label: string; href: string };

type ResultGroup = { key: string; label: string; rows: ResultRow[] };

export default function SearchScreen() {
  const { session } = useAuth();
  const { colors, styles } = useThemedStyles(makeStyles);

  const categories = useCategories();
  const funds = useFunds();
  const investments = useInvestments();
  const creditCards = useCreditCards();
  const wishlist = usePurchaseWishlist();

  const [query, setQuery] = useState("");
  const trimmed = query.trim();
  const needle = trimmed.toLowerCase();

  const groups = useMemo<ResultGroup[]>(() => {
    if (needle.length === 0) return [];
    const match = (text: string | null | undefined) =>
      typeof text === "string" && text.toLowerCase().includes(needle);

    const built: ResultGroup[] = [
      {
        key: "categories",
        label: "Categories",
        rows: (categories.data ?? [])
          .filter((c) => match(c.name))
          .map((c) => ({ id: c.id, label: c.name, href: "/categories" })),
      },
      {
        key: "funds",
        label: "Goals",
        rows: (funds.data ?? [])
          .filter((f) => match(f.name))
          .map((f) => ({ id: f.id, label: f.name, href: "/(app)/funds" })),
      },
      {
        key: "investments",
        label: "Investments",
        rows: (investments.data ?? [])
          .filter((i) => match(i.name))
          .map((i) => ({ id: i.id, label: i.name, href: "/(app)/investments" })),
      },
      {
        key: "cards",
        label: "Cards",
        rows: (creditCards.data ?? [])
          .filter((c) => match(c.name))
          .map((c) => ({ id: c.id, label: c.name, href: "/credit-cards" })),
      },
      {
        key: "wishlist",
        label: "Wishlist",
        rows: (wishlist.data ?? [])
          .filter((w) => match(w.title))
          .map((w) => ({ id: w.id, label: w.title, href: "/wishlist" })),
      },
    ];

    return built.filter((g) => g.rows.length > 0);
  }, [needle, categories.data, funds.data, investments.data, creditCards.data, wishlist.data]);

  if (!session) return <Redirect href="/sign-in" />;

  const hasQuery = trimmed.length > 0;
  const hasResults = groups.length > 0;

  return (
    <Screen>
      <ScreenHeader title="Search" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <TextField
          label="Search"
          value={query}
          onChangeText={setQuery}
          placeholder="Search categories, goals, investments…"
          autoFocus
          autoCapitalize="none"
        />

        {!hasQuery ? (
          <Card>
            <Muted>Type to search across your finances.</Muted>
          </Card>
        ) : !hasResults ? (
          <Card>
            <Muted>No results for &ldquo;{trimmed}&rdquo;.</Muted>
          </Card>
        ) : (
          groups.map((group) => (
            <View key={group.key} style={styles.group}>
              <SectionLabel>{group.label}</SectionLabel>
              <Card style={styles.listCard}>
                {group.rows.map((row, i) => (
                  <Pressable
                    key={row.id}
                    onPress={() => router.push(row.href)}
                    style={({ pressed }) => [
                      styles.row,
                      i > 0 && styles.rowBorder,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.rowLabel} numberOfLines={1}>
                      {row.label}
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
                  </Pressable>
                ))}
              </Card>
            </View>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: { padding: spacing.lg, gap: spacing.lg },
    group: { gap: spacing.sm },
    listCard: { padding: 0, overflow: "hidden" },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      padding: spacing.lg,
    },
    rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
    pressed: { backgroundColor: colors.muted },
    rowLabel: { flex: 1, fontSize: 15, fontWeight: "600", color: colors.foreground },
  });
