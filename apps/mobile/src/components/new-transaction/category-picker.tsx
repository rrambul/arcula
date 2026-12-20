import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { TransactionType } from "@arcula/shared-types";
import type { Category } from "@arcula/shared-types";

import { useTranslations } from "@/lib/i18n";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";
import { makeFieldStyles } from "@/components/field-styles";

export interface CategorySuggestion {
  id: string;
  name: string;
}

/**
 * Category chips for the current type, an empty message when there are none,
 * and the AI suggestion chip while no category is picked.
 */
export function CategoryPicker({
  type,
  categories,
  value,
  onChange,
  suggestion,
  onApplySuggestion,
}: {
  type: TransactionType;
  /** Already filtered to the categories of `type`. */
  categories: Category[];
  value: string | null;
  onChange: (categoryId: string) => void;
  suggestion: CategorySuggestion | null;
  onApplySuggestion: () => void;
}) {
  const { colors, styles: field } = useThemedStyles(makeFieldStyles);
  const { styles } = useThemedStyles(makeStyles);
  const t = useTranslations();
  return (
    <View style={field.field}>
      <Text style={field.label}>{t("transactionForm.category")}</Text>
      {categories.length === 0 ? (
        <Text style={field.muted}>
          {t(
            type === TransactionType.EXPENSE
              ? "transactionForm.noExpenseCategories"
              : "transactionForm.noIncomeCategories",
          )}
        </Text>
      ) : (
        <View style={styles.chips}>
          {categories.map((c) => (
            <CategoryChip
              key={c.id}
              category={c}
              active={c.id === value}
              onPress={() => onChange(c.id)}
            />
          ))}
        </View>
      )}
      {suggestion && !value ? (
        <Pressable onPress={onApplySuggestion} style={styles.suggestion} hitSlop={6}>
          <Ionicons name="sparkles-outline" size={13} color={colors.primary} />
          <Text style={styles.suggestionText}>
            {t("transactionForm.suggested", { name: suggestion.name })}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function CategoryChip({
  category,
  active,
  onPress,
}: {
  category: Category;
  active: boolean;
  onPress: () => void;
}) {
  const { colors, styles } = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        active && {
          backgroundColor: category.color ?? colors.primary,
          borderColor: category.color ?? colors.primary,
        },
      ]}
    >
      {active && <Ionicons name="checkmark" size={13} color={colors.primaryForeground} />}
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{category.name}</Text>
    </Pressable>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: spacing.md,
      paddingVertical: 8,
      borderRadius: 999,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    chipText: { fontSize: 14, color: colors.foreground },
    chipTextActive: { color: colors.primaryForeground, fontWeight: "600" },
    suggestion: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      alignSelf: "flex-start",
      paddingHorizontal: spacing.md,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.primary,
      backgroundColor: colors.muted,
    },
    suggestionText: { fontSize: 13, fontWeight: "600", color: colors.primary },
  });
