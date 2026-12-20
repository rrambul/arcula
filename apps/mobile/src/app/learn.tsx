import { Ionicons } from "@expo/vector-icons";
import { Redirect } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { HelpButton } from "@/components/help-button";
import { ScreenHeader } from "@/components/screen-header";
import { Card, Muted, Screen, SectionLabel } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { GUIDES, guideContent, type GuideEntry } from "@/lib/guides";
import { useLocale } from "@/lib/i18n";
import { useSeenGuides } from "@/lib/prefs";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

type Section = GuideEntry["section"];

const SECTION_ORDER: Section[] = ["overview", "money", "plan", "setup"];

const SECTION_LABELS: Record<Section, string> = {
  overview: "Overview",
  money: "Money",
  plan: "Plan",
  setup: "Setup",
};

export default function LearnScreen() {
  const { session } = useAuth();
  const { locale } = useLocale();
  const { hasSeen } = useSeenGuides();
  const { styles } = useThemedStyles(makeStyles);

  if (!session) return <Redirect href="/sign-in" />;

  const seenCount = GUIDES.filter((g) => hasSeen(g.id)).length;

  return (
    <Screen>
      <ScreenHeader title="Learn" />
      <ScrollView contentContainerStyle={styles.content}>
        <Muted>
          {seenCount} of {GUIDES.length} guides explored
        </Muted>

        {SECTION_ORDER.map((section) => {
          const guides = GUIDES.filter((g) => g.section === section);
          if (guides.length === 0) return null;
          return (
            <View key={section} style={styles.section}>
              <SectionLabel>{SECTION_LABELS[section]}</SectionLabel>
              {guides.map((guide) => (
                <GuideCard key={guide.id} guide={guide} locale={locale} />
              ))}
            </View>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

function GuideCard({ guide, locale }: { guide: GuideEntry; locale: "en" | "pt" }) {
  const { colors, styles } = useThemedStyles(makeStyles);
  const content = guideContent(guide, locale);
  return (
    <Card style={styles.card}>
      <View style={styles.icon}>
        <Ionicons name={guide.icon} size={20} color={colors.primary} />
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.title} numberOfLines={1}>
          {content.title}
        </Text>
        <Text style={styles.purpose}>{content.purpose}</Text>
      </View>
      <HelpButton guideId={guide.id} />
    </Card>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: { padding: spacing.lg, gap: spacing.lg },
    section: { gap: spacing.sm },
    card: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
    icon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.muted,
    },
    cardBody: { flex: 1, gap: spacing.xs },
    title: { fontSize: 16, fontWeight: "700", color: colors.foreground },
    purpose: { fontSize: 13, lineHeight: 19, color: colors.mutedForeground },
  });
