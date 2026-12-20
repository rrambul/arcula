import { useState } from "react";
import { Redirect, router } from "expo-router";
import { Alert, Text } from "react-native";

import { makeFieldStyles } from "@/components/field-styles";
import { Button, FormScreen, TextField } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useTranslations } from "@/lib/i18n";
import { passwordPairError } from "@/lib/password-form";
import { useThemedStyles } from "@/lib/theme-context";

export default function ChangePasswordScreen() {
  const { session, updatePassword } = useAuth();
  const { styles } = useThemedStyles(makeFieldStyles);
  const t = useTranslations();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!session) return <Redirect href="/sign-in" />;

  async function onSubmit() {
    setError(null);
    const invalid = passwordPairError(password, confirm);
    if (invalid) {
      setError(t(invalid));
      return;
    }
    setSubmitting(true);
    // Supabase's updateUser does not require the current password — an active
    // session is enough to change it.
    const result = await updatePassword(password);
    setSubmitting(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    Alert.alert("Password changed", "Your password has been updated.");
    router.back();
  }

  const canSubmit = password.length > 0 && confirm.length > 0 && !submitting;

  return (
    <FormScreen title="Change password" onCancel={() => router.back()}>
      <TextField
        label="New password"
        value={password}
        onChangeText={setPassword}
        placeholder="At least 8 characters"
        secureTextEntry
        autoCapitalize="none"
      />

      <TextField
        label="Confirm new password"
        value={confirm}
        onChangeText={setConfirm}
        placeholder="Re-enter your new password"
        secureTextEntry
        autoCapitalize="none"
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button
        label="Update password"
        onPress={onSubmit}
        loading={submitting}
        disabled={!canSubmit}
      />
    </FormScreen>
  );
}
