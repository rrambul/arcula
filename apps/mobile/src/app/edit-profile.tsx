import { useState } from "react";
import { Redirect, router } from "expo-router";
import { Text } from "react-native";

import { useProfile, useUpdateProfile } from "@/api/use-finances";
import { makeFieldStyles } from "@/components/field-styles";
import { Button, FormScreen, Segmented, TextField } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useThemedStyles } from "@/lib/theme-context";

type Currency = "BRL" | "USD" | "EUR" | "GBP";

const CURRENCIES: Currency[] = ["BRL", "USD", "EUR", "GBP"];

function toCurrency(value: string | undefined): Currency {
  return CURRENCIES.includes(value as Currency) ? (value as Currency) : "BRL";
}

export default function EditProfileScreen() {
  const { session } = useAuth();
  const { data: profile } = useProfile();
  const { styles } = useThemedStyles(makeFieldStyles);

  const update = useUpdateProfile();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? "");
  const [currency, setCurrency] = useState<Currency>(toCurrency(profile?.currency));
  const [error, setError] = useState<string | null>(null);

  if (!session) return <Redirect href="/sign-in" />;

  const canSave = !update.isPending;

  async function onSave() {
    setError(null);
    try {
      await update.mutateAsync({ displayName: displayName.trim(), currency });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save. Try again.");
    }
  }

  return (
    <FormScreen title="Edit profile" onCancel={() => router.back()}>
      <TextField
        label="Name"
        value={displayName}
        onChangeText={setDisplayName}
        placeholder="Your name"
        maxLength={60}
      />

      <Segmented<Currency>
        value={currency}
        onChange={setCurrency}
        options={[
          { value: "BRL", label: "BRL" },
          { value: "USD", label: "USD" },
          { value: "EUR", label: "EUR" },
          { value: "GBP", label: "GBP" },
        ]}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button
        label="Save changes"
        onPress={onSave}
        loading={update.isPending}
        disabled={!canSave}
      />
    </FormScreen>
  );
}
