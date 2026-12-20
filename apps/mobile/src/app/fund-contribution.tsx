import { useState } from "react";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import { useAddFundContribution } from "@/api/use-finances";
import { makeFieldStyles } from "@/components/field-styles";
import { DateField } from "@/components/forms";
import {
  buildContributionPayload,
  canSaveContribution,
  contributionDateValid,
  initialContributionForm,
} from "@/components/fund-contribution/contribution-form";
import { Button, FormScreen, Segmented, TextField } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useTranslations } from "@/lib/i18n";
import { useThemedStyles } from "@/lib/theme-context";
import { useFormFields } from "@/lib/use-form-fields";

export default function FundContributionScreen() {
  const { session } = useAuth();
  const { fundId, fundName } = useLocalSearchParams<{ fundId?: string; fundName?: string }>();
  const add = useAddFundContribution();
  const { styles } = useThemedStyles(makeFieldStyles);
  const t = useTranslations();

  const { form, setField } = useFormFields(() => initialContributionForm());
  const [error, setError] = useState<string | null>(null);

  if (!session) return <Redirect href="/sign-in" />;
  if (!fundId) return <Redirect href="/funds" />;

  const canSave = canSaveContribution(form, add.isPending);

  async function onSave() {
    if (!fundId) return;
    if (!contributionDateValid(form)) {
      setError(t("forms.invalidDate"));
      return;
    }
    setError(null);
    try {
      await add.mutateAsync({ fundId, input: buildContributionPayload(form) });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save. Try again.");
    }
  }

  return (
    <FormScreen
      title={fundName ? `Add to ${fundName}` : "Add contribution"}
      onCancel={() => router.back()}
    >
      <TextField
        label="Amount"
        value={form.amount}
        onChangeText={(v) => setField("amount", v)}
        placeholder="0.00"
        keyboardType="decimal-pad"
        inputMode="decimal"
        large
      />

      <TextField
        label="Note (optional)"
        value={form.description}
        onChangeText={(v) => setField("description", v)}
        placeholder="e.g. Monthly deposit"
        maxLength={500}
      />

      <DateField label="Date" value={form.date} onChange={(v) => setField("date", v)} />

      <View style={styles.field}>
        <Text style={styles.label}>Type</Text>
        <Segmented
          value={form.planned ? "planned" : "now"}
          onChange={(v) => setField("planned", v === "planned")}
          options={[
            { value: "now", label: "Add now" },
            { value: "planned", label: "Planned" },
          ]}
        />
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button
        label="Add contribution"
        onPress={onSave}
        loading={add.isPending}
        disabled={!canSave}
      />
    </FormScreen>
  );
}
