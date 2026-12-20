import { Ionicons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { CategoryType } from "@arcula/shared-types";
import type { Category } from "@arcula/shared-types";

import { useCategories } from "@/api/use-finances";
import { Fab } from "@/components/fab";
import { ScreenHeader } from "@/components/screen-header";
import { Card, Screen, SectionLabel, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

export default function CategoriesScreen() {
  const { session } = useAuth();
  const { data, isLoading, error, refetch, isRefetching } = useCategories();
  const { colors, styles } = useThemedStyles(makeStyles);

  if (!session) return <Redirect href="/sign-in" />;

  const categories = data ?? [];
  const expense = categories.filter((c) => c.type === CategoryType.EXPENSE);
  const income = categories.filter((c) => c.type === CategoryType.RECEIVABLE);

  return (
    <Screen>
      <ScreenHeader title="Categories" />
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
            <Text style={styles.muted}>Couldn&apos;t load categories. Pull down to retry.</Text>
          </Card>
        ) : categories.length === 0 ? (
          <Card>
            <Text style={styles.muted}>No categories yet. Tap + to add one.</Text>
          </Card>
        ) : (
          <>
            <Group label="Expenses" items={expense} />
            <Group label="Income" items={income} />
          </>
        )}
      </ScrollView>
      <Fab label="Add category" onPress={() => router.push("/new-category")} />
    </Screen>
  );
}

function Group({ label, items }: { label: string; items: Category[] }) {
  const { styles } = useThemedStyles(makeStyles);
  if (items.length === 0) return null;
  return (
    <View style={styles.group}>
      <SectionLabel>{label}</SectionLabel>
      <Card style={styles.listCard}>
        {items.map((c, i) => (
          <CategoryRow key={c.id} category={c} divider={i > 0} />
        ))}
      </Card>
    </View>
  );
}

function CategoryRow({ category, divider }: { category: Category; divider: boolean }) {
  const { colors, styles } = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/new-category", params: { id: category.id } })}
      style={({ pressed }) => [styles.row, divider && styles.rowBorder, pressed && styles.pressed]}
    >
      <View style={[styles.swatch, { backgroundColor: category.color ?? colors.accent }]}>
        {category.icon ? <Text style={styles.icon}>{category.icon}</Text> : null}
      </View>
      <Text style={styles.name} numberOfLines={1}>
        {category.name}
      </Text>
      <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
    </Pressable>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: { padding: spacing.lg, gap: spacing.lg },
    muted: { fontSize: 13, color: colors.mutedForeground },
    group: { gap: spacing.sm },
    listCard: { padding: 0, overflow: "hidden" },
    row: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg },
    rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
    pressed: { backgroundColor: colors.muted },
    swatch: {
      width: 32,
      height: 32,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    icon: { fontSize: 16 },
    name: { flex: 1, fontSize: 15, fontWeight: "600", color: colors.foreground },
  });
