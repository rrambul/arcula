import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/ui";
import { type MessageKey, useTranslations } from "@/lib/i18n";
import type { EditLoadStatus } from "@/lib/edit-load-status";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

export type { EditLoadStatus } from "@/lib/edit-load-status";

/** The text shown for each status, as i18n keys. */
export interface EditLoadMessages {
  loading: MessageKey;
  loadFailed: MessageKey;
  notFound: MessageKey;
}

/** Generic wording for any record; the transaction form passes its own. */
const DEFAULT_MESSAGES: EditLoadMessages = {
  loading: "common.loading",
  loadFailed: "editForm.loadFailed",
  notFound: "editForm.notFound",
};

/**
 * Stands in for the form while the row being edited is not loaded: a spinner
 * while it loads, a retry on a failed load, a message when the row is gone.
 */
export function EditLoadState({
  status,
  onRetry,
  messages = DEFAULT_MESSAGES,
}: {
  status: EditLoadStatus;
  onRetry: () => void;
  messages?: EditLoadMessages;
}) {
  const { colors, styles } = useThemedStyles(makeStyles);
  const t = useTranslations();
  return (
    <View style={styles.box}>
      {status === "loading" ? (
        <>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.text}>{t(messages.loading)}</Text>
        </>
      ) : status === "error" ? (
        <>
          <Text style={styles.text}>{t(messages.loadFailed)}</Text>
          <Button label={t("common.retry")} onPress={onRetry} variant="ghost" />
        </>
      ) : (
        <Text style={styles.text}>{t(messages.notFound)}</Text>
      )}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    box: { padding: spacing.xl, gap: spacing.md, alignItems: "center" },
    text: { fontSize: 14, color: colors.mutedForeground, textAlign: "center" },
  });
