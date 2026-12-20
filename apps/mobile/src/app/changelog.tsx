import { useEffect } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { formatDate } from "@arcula/shared-utils";

import { Badge, Card, Muted, Screen, SectionLabel } from "@/components/ui";
import { ScreenHeader } from "@/components/screen-header";
import { CHANGELOG, type ChangelogChangeType } from "@/lib/changelog-data";
import { useLocale } from "@/lib/i18n";
import { useSeenChangelog } from "@/lib/prefs";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

const TYPE_LABEL: Record<ChangelogChangeType, string> = {
  added: "Added",
  improved: "Improved",
  fixed: "Fixed",
};

export default function ChangelogScreen() {
  const { locale } = useLocale();
  const { colors, styles } = useThemedStyles(makeStyles);
  const { markSeen } = useSeenChangelog(CHANGELOG[0]?.version);

  useEffect(() => {
    markSeen();
  }, [markSeen]);

  const typeColor = (type: ChangelogChangeType): string =>
    type === "added" ? colors.income : type === "fixed" ? colors.expense : colors.accent;

  return (
    <Screen>
      <ScreenHeader title="What's new" />
      <ScrollView contentContainerStyle={styles.content}>
        {CHANGELOG.map((entry) => (
          <View key={entry.version} style={styles.entry}>
            <View style={styles.head}>
              <SectionLabel>{entry.version}</SectionLabel>
              <Muted>{formatDate(new Date(entry.date))}</Muted>
            </View>
            <Card>
              <View style={styles.items}>
                {entry.items.map((item, i) => (
                  <View key={i} style={styles.item}>
                    <View style={styles.tag}>
                      <Badge label={TYPE_LABEL[item.type]} color={typeColor(item.type)} />
                    </View>
                    <Text style={styles.itemText}>{locale === "pt" ? item.pt : item.en}</Text>
                  </View>
                ))}
              </View>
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
    entry: { gap: spacing.sm },
    head: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    items: { gap: spacing.md },
    item: { gap: spacing.xs },
    tag: { flexDirection: "row" },
    itemText: { fontSize: 14, color: colors.foreground, lineHeight: 20 },
  });
