import { useState } from "react";
import Constants from "expo-constants";
import * as Device from "expo-device";
import { Redirect, router } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { FeedbackType } from "@arcula/shared-types";

import { useSubmitFeedback } from "@/api/use-finances";
import { makeFieldStyles } from "@/components/field-styles";
import { ScreenHeader } from "@/components/screen-header";
import { Button, Card, Screen, Segmented, TextField } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { spacing, type ThemeColors } from "@/lib/theme";
import { useThemedStyles } from "@/lib/theme-context";

export default function FeedbackScreen() {
  const { session } = useAuth();
  const { styles: field } = useThemedStyles(makeFieldStyles);
  const { styles } = useThemedStyles(makeStyles);

  const submit = useSubmitFeedback();

  const [type, setType] = useState<FeedbackType>(FeedbackType.FEEDBACK);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const appVersion = Constants.expoConfig?.version ?? "1.0.0";
  const deviceLabel = `${Device.manufacturer ?? ""} ${Device.modelName ?? ""}`.trim();
  const osLabel = `${Device.osName ?? ""} ${Device.osVersion ?? ""}`.trim();
  const deviceContext = [appVersion, deviceLabel, osLabel].filter(Boolean).join(" · ");

  if (!session) return <Redirect href="/sign-in" />;

  const canSubmit = message.trim().length > 0 && !submit.isPending;

  async function onSubmit() {
    setError(null);
    try {
      await submit.mutateAsync({
        type,
        message: message.trim(),
        appVersion: deviceContext,
      });
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't send. Try again.");
    }
  }

  return (
    <Screen>
      <ScreenHeader title="Send feedback" />
      <ScrollView contentContainerStyle={styles.content}>
        {sent ? (
          <Card>
            <Text style={styles.thanks}>Thanks for the feedback!</Text>
            <Text style={styles.thanksHint}>
              We read every message and use it to improve Arcula.
            </Text>
            <View style={styles.doneBtn}>
              <Button label="Done" onPress={() => router.back()} />
            </View>
          </Card>
        ) : (
          <>
            <Text style={styles.description}>
              Tell us what you love, what's broken, or what you'd like to see next. Every message
              reaches the team building Arcula.
            </Text>

            <Segmented<FeedbackType>
              value={type}
              onChange={setType}
              options={[
                { value: FeedbackType.FEEDBACK, label: "Feedback" },
                { value: FeedbackType.SUPPORT, label: "Support" },
                { value: FeedbackType.BUG, label: "Bug" },
              ]}
            />

            <TextField
              label="Message"
              value={message}
              onChangeText={setMessage}
              placeholder="Tell us what's on your mind…"
              multiline
              maxLength={2000}
            />

            {error ? <Text style={field.error}>{error}</Text> : null}

            <Text style={styles.contextNote}>
              Your app version and device are included to help us debug.
            </Text>

            <Button
              label="Submit"
              onPress={onSubmit}
              loading={submit.isPending}
              disabled={!canSubmit}
            />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: { padding: spacing.lg, gap: spacing.lg },
    description: { fontSize: 14, lineHeight: 20, color: colors.mutedForeground },
    contextNote: { fontSize: 12, color: colors.mutedForeground },
    thanks: { fontSize: 18, fontWeight: "700", color: colors.foreground },
    thanksHint: { fontSize: 13, color: colors.mutedForeground, marginTop: spacing.sm },
    doneBtn: { marginTop: spacing.lg },
  });
