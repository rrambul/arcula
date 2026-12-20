import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { getGuide, guideContent } from "../lib/guides";
import { useLocale } from "../lib/i18n";
import { useGuideNudgesEnabled, useSeenGuides } from "../lib/prefs";
import { radius, spacing, type ThemeColors } from "../lib/theme";
import { useThemedStyles } from "../lib/theme-context";

/**
 * A "?" icon that opens the feature guide for `guideId`. Shows a small nudge dot
 * until the guide has been opened (when feature tips are enabled). The guide
 * modal lists what the screen does, key actions, a tip/FAQ, and a deep-link into
 * the assistant seeded with a relevant question.
 */
export function HelpButton({ guideId }: { guideId: string }) {
  const { colors, styles } = useThemedStyles(makeStyles);
  const { locale } = useLocale();
  const { hasSeen, markSeen } = useSeenGuides();
  const { enabled: nudges } = useGuideNudgesEnabled();
  const [open, setOpen] = useState(false);

  const guide = getGuide(guideId);
  if (!guide) return null;
  const { askSeed } = guide;
  const content = guideContent(guide, locale);
  const showNudge = nudges && !hasSeen(guideId);

  function onOpen() {
    setOpen(true);
    markSeen(guideId);
  }

  function ask() {
    setOpen(false);
    router.push(`/chat?ask=${encodeURIComponent(askSeed)}` as never);
  }

  return (
    <>
      <Pressable
        onPress={onOpen}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={`Help: ${content.title}`}
        style={styles.trigger}
      >
        <Ionicons name="help-circle-outline" size={22} color={colors.mutedForeground} />
        {showNudge ? <View style={styles.nudge} /> : null}
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => undefined}>
            <View style={styles.sheetHeader}>
              <Text style={styles.title}>{content.title}</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={10} accessibilityRole="button">
                <Ionicons name="close" size={22} color={colors.mutedForeground} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.body}>
              <Text style={styles.purpose}>{content.purpose}</Text>

              <Text style={styles.sectionLabel}>How to</Text>
              {content.keyActions.map((a, i) => (
                <View key={i} style={styles.actionRow}>
                  <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
                  <Text style={styles.actionText}>{a}</Text>
                </View>
              ))}

              {content.tip ? (
                <View style={styles.tip}>
                  <Ionicons name="bulb-outline" size={16} color={colors.accent} />
                  <Text style={styles.tipText}>{content.tip}</Text>
                </View>
              ) : null}

              {content.faq ? (
                <View style={styles.faq}>
                  <Text style={styles.faqQ}>{content.faq.q}</Text>
                  <Text style={styles.faqA}>{content.faq.a}</Text>
                </View>
              ) : null}

              <Pressable onPress={ask} style={styles.askBtn} accessibilityRole="button">
                <Ionicons name="sparkles" size={16} color={colors.primaryForeground} />
                <Text style={styles.askText}>Ask the assistant</Text>
              </Pressable>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    trigger: { padding: 2 },
    nudge: {
      position: "absolute",
      top: 0,
      right: 0,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.primary,
    },
    backdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.4)",
      justifyContent: "flex-end",
    },
    sheet: {
      backgroundColor: colors.card,
      borderTopLeftRadius: radius.lg,
      borderTopRightRadius: radius.lg,
      maxHeight: "80%",
      paddingBottom: spacing.xl,
    },
    sheetHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: spacing.lg,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    title: { fontSize: 18, fontWeight: "700", color: colors.foreground },
    body: { padding: spacing.lg, gap: spacing.md },
    purpose: { fontSize: 14, lineHeight: 20, color: colors.foreground },
    sectionLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.mutedForeground,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginTop: spacing.sm,
    },
    actionRow: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" },
    actionText: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.foreground },
    tip: {
      flexDirection: "row",
      gap: spacing.sm,
      backgroundColor: colors.muted,
      borderRadius: radius.md,
      padding: spacing.md,
    },
    tipText: { flex: 1, fontSize: 13, lineHeight: 19, color: colors.foreground },
    faq: { gap: spacing.xs, marginTop: spacing.sm },
    faqQ: { fontSize: 14, fontWeight: "600", color: colors.foreground },
    faqA: { fontSize: 13, lineHeight: 19, color: colors.mutedForeground },
    askBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.sm,
      backgroundColor: colors.primary,
      borderRadius: radius.md,
      paddingVertical: 14,
      marginTop: spacing.md,
    },
    askText: { color: colors.primaryForeground, fontWeight: "700", fontSize: 15 },
  });
