import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Card, Screen, SectionLabel, useTabBarSpace } from "@/components/ui";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

type Item = { icon: keyof typeof Ionicons.glyphMap; label: string; href: Href };
type Section = { title: string; items: Item[] };

const SECTIONS: Section[] = [
  {
    title: "Manage",
    items: [
      { icon: "pricetags", label: "Categories", href: "/categories" },
      { icon: "card", label: "Credit cards", href: "/credit-cards" },
      { icon: "calendar", label: "Installments", href: "/installments" },
      { icon: "pie-chart", label: "Budgets", href: "/budgets" },
      { icon: "heart", label: "Wishlist", href: "/wishlist" },
    ],
  },
  {
    title: "Insights",
    items: [
      { icon: "sparkles", label: "AI insights", href: "/insights" },
      { icon: "chatbubbles", label: "Assistant", href: "/chat" },
    ],
  },
  {
    title: "App",
    items: [
      { icon: "search", label: "Search", href: "/search" },
      { icon: "notifications", label: "Notifications", href: "/notifications" },
      { icon: "book", label: "Learn", href: "/learn" },
      { icon: "sparkles-outline", label: "What's new", href: "/changelog" },
      { icon: "chatbox-ellipses", label: "Send feedback", href: "/feedback" },
      { icon: "settings-sharp", label: "Settings", href: "/settings" },
    ],
  },
];

export default function MoreScreen() {
  const { colors, styles } = useThemedStyles(makeStyles);
  const tabBarSpace = useTabBarSpace();
  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace + spacing.lg }]}
      >
        <Text style={styles.heading}>More</Text>
        {SECTIONS.map((section) => (
          <View key={section.title} style={styles.section}>
            <SectionLabel>{section.title}</SectionLabel>
            <Card style={styles.card}>
              {section.items.map((item, i) => (
                <Pressable
                  key={item.label}
                  onPress={() => router.push(item.href)}
                  style={({ pressed }) => [
                    styles.row,
                    i > 0 && styles.rowBorder,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.iconWrap}>
                    <Ionicons name={item.icon} size={18} color={colors.primary} />
                  </View>
                  <Text style={styles.label}>{item.label}</Text>
                  <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
                </Pressable>
              ))}
            </Card>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: { padding: spacing.lg, gap: spacing.lg },
    heading: { fontSize: 28, fontWeight: "800", color: colors.foreground, letterSpacing: -0.5 },
    section: { gap: spacing.sm },
    card: { padding: 0, overflow: "hidden" },
    row: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg },
    rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
    pressed: { backgroundColor: colors.muted },
    iconWrap: {
      width: 32,
      height: 32,
      borderRadius: 8,
      backgroundColor: colors.muted,
      alignItems: "center",
      justifyContent: "center",
    },
    label: { flex: 1, fontSize: 15, fontWeight: "600", color: colors.foreground },
  });
