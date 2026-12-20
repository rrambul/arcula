import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { isValidDateInput, todayInput } from "@/lib/date-input";
import { radius, spacing, type ThemeColors } from "../lib/theme";
import { useThemedStyles } from "../lib/theme-context";
import { makeFieldStyles } from "./field-styles";

/**
 * Labeled date entry. Works on a `YYYY-MM-DD` string and shows a "Today" quick
 * button plus an inline validity hint — a dependency-free, fully testable
 * alternative to a native date picker.
 */
export function DateField({
  label,
  value,
  onChange,
  optional,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  optional?: boolean;
}) {
  const { colors, styles: field } = useThemedStyles(makeFieldStyles);
  const { styles } = useThemedStyles(makeStyles);
  const invalid = value.length > 0 && !isValidDateInput(value);
  return (
    <View style={field.field}>
      <View style={styles.dateHeader}>
        <Text style={field.label}>{label}</Text>
        <Pressable onPress={() => onChange(todayInput())} hitSlop={8} accessibilityRole="button">
          <Text style={styles.todayLink}>Today</Text>
        </Pressable>
      </View>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="YYYY-MM-DD"
        placeholderTextColor={colors.mutedForeground}
        keyboardType="numbers-and-punctuation"
        autoCapitalize="none"
        maxLength={10}
        accessibilityLabel={label}
        style={[field.input, invalid && styles.inputInvalid]}
      />
      {invalid ? <Text style={field.error}>Use the format YYYY-MM-DD.</Text> : null}
      {optional ? <Text style={field.hint}>Optional</Text> : null}
    </View>
  );
}

export interface ChipOption<T extends string> {
  value: T;
  label: string;
  color?: string | null;
}

/** Single-select chip row with an optional "None" choice. */
export function ChipSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  allowNone,
  noneLabel = "None",
  emptyText,
}: {
  label?: string;
  value: T | null;
  options: ChipOption<T>[];
  onChange: (value: T | null) => void;
  allowNone?: boolean;
  noneLabel?: string;
  emptyText?: string;
}) {
  const { colors, styles: field } = useThemedStyles(makeFieldStyles);
  const { styles } = useThemedStyles(makeStyles);
  if (options.length === 0 && emptyText) {
    return (
      <View style={field.field}>
        {label ? <Text style={field.label}>{label}</Text> : null}
        <Text style={field.hint}>{emptyText}</Text>
      </View>
    );
  }
  return (
    <View style={field.field}>
      {label ? <Text style={field.label}>{label}</Text> : null}
      <View style={styles.chips}>
        {allowNone ? (
          <Chip
            label={noneLabel}
            active={value === null}
            onPress={() => onChange(null)}
            colors={colors}
            styles={styles}
          />
        ) : null}
        {options.map((opt) => (
          <Chip
            key={opt.value}
            label={opt.label}
            active={opt.value === value}
            activeColor={opt.color ?? undefined}
            onPress={() => onChange(opt.value)}
            colors={colors}
            styles={styles}
          />
        ))}
      </View>
    </View>
  );
}

/** Multi-select chip row. */
export function MultiChipSelect<T extends string>({
  label,
  values,
  options,
  onChange,
  emptyText,
}: {
  label?: string;
  values: T[];
  options: ChipOption<T>[];
  onChange: (values: T[]) => void;
  emptyText?: string;
}) {
  const { colors, styles: field } = useThemedStyles(makeFieldStyles);
  const { styles } = useThemedStyles(makeStyles);
  if (options.length === 0 && emptyText) {
    return (
      <View style={field.field}>
        {label ? <Text style={field.label}>{label}</Text> : null}
        <Text style={field.hint}>{emptyText}</Text>
      </View>
    );
  }
  function toggle(v: T) {
    onChange(values.includes(v) ? values.filter((x) => x !== v) : [...values, v]);
  }
  return (
    <View style={field.field}>
      {label ? <Text style={field.label}>{label}</Text> : null}
      <View style={styles.chips}>
        {options.map((opt) => (
          <Chip
            key={opt.value}
            label={opt.label}
            active={values.includes(opt.value)}
            activeColor={opt.color ?? undefined}
            onPress={() => toggle(opt.value)}
            colors={colors}
            styles={styles}
          />
        ))}
      </View>
    </View>
  );
}

function Chip({
  label,
  active,
  activeColor,
  onPress,
  colors,
  styles,
}: {
  label: string;
  active: boolean;
  activeColor?: string;
  onPress: () => void;
  colors: ThemeColors;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[
        styles.chip,
        active && {
          backgroundColor: activeColor ?? colors.primary,
          borderColor: activeColor ?? colors.primary,
        },
      ]}
    >
      {active ? <Ionicons name="checkmark" size={13} color={colors.primaryForeground} /> : null}
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const EMOJI_CHOICES = [
  "💰",
  "🏠",
  "🍔",
  "🚗",
  "🛒",
  "💡",
  "🎬",
  "✈️",
  "🏥",
  "📚",
  "👕",
  "🎁",
  "📱",
  "🐶",
  "💪",
  "☕",
  "🍺",
  "💼",
  "🎓",
  "🧾",
  "💳",
  "🪙",
  "📈",
  "🎯",
  "❤️",
  "🛫",
  "🏦",
  "🔧",
  "🎮",
  "🌱",
];

/** Emoji picker: a tappable grid plus a free-text fallback for any glyph. */
export function EmojiField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { colors, styles: field } = useThemedStyles(makeFieldStyles);
  const { styles } = useThemedStyles(makeStyles);
  return (
    <View style={field.field}>
      <Text style={field.label}>{label}</Text>
      <View style={styles.emojiGrid}>
        {EMOJI_CHOICES.map((e) => {
          const active = e === value;
          return (
            <Pressable
              key={e}
              onPress={() => onChange(e)}
              accessibilityRole="button"
              accessibilityLabel={`Emoji ${e}`}
              accessibilityState={{ selected: active }}
              style={[styles.emoji, active && styles.emojiActive]}
            >
              <Text style={styles.emojiText}>{e}</Text>
            </Pressable>
          );
        })}
      </View>
      <TextInput
        value={value}
        onChangeText={(t) => onChange(t.slice(0, 2))}
        placeholder="Or type one"
        placeholderTextColor={colors.mutedForeground}
        maxLength={2}
        accessibilityLabel={`${label} custom`}
        style={field.input}
      />
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    dateHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    todayLink: { fontSize: 13, fontWeight: "600", color: colors.primary },
    inputInvalid: { borderColor: colors.destructive },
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
    emojiGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
    emoji: {
      width: 40,
      height: 40,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    emojiActive: { borderColor: colors.primary, backgroundColor: colors.muted },
    emojiText: { fontSize: 20 },
  });
