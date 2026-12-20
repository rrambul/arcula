import { useState } from "react";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import { MovementType } from "@arcula/shared-types";

import { useAddMovement } from "@/api/use-finances";
import { makeFieldStyles } from "@/components/field-styles";
import { DateField } from "@/components/forms";
import {
  buildMovementPayload,
  canSaveMovement,
  initialMovementForm,
  movementDateValid,
} from "@/components/investment-contribution/movement-form";
import { Button, FormScreen, Segmented, TextField } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useTranslations } from "@/lib/i18n";
import { useThemedStyles } from "@/lib/theme-context";
import { useFormFields } from "@/lib/use-form-fields";

export default function InvestmentContributionScreen() {
  const { session } = useAuth();
  const { investmentId, investmentName } = useLocalSearchParams<{
    investmentId?: string;
    investmentName?: string;
  }>();
  const add = useAddMovement();
  const { styles } = useThemedStyles(makeFieldStyles);
  const t = useTranslations();

  const { form, setField } = useFormFields(() => initialMovementForm());
  const [error, setError] = useState<string | null>(null);

  if (!session) return <Redirect href="/sign-in" />;
  if (!investmentId) return <Redirect href="/investments" />;

  const canSave = canSaveMovement(form, add.isPending);

  async function onSave() {
    if (!investmentId) return;
    if (!movementDateValid(form)) {
      setError(t("forms.invalidDate"));
      return;
    }
    setError(null);
    try {
      await add.mutateAsync({ investmentId, input: buildMovementPayload(form) });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save. Try again.");
    }
  }

  return (
    <FormScreen
      title={investmentName ? `Add to ${investmentName}` : "Add contribution"}
      onCancel={() => router.back()}
    >
      <View style={styles.field}>
        <Text style={styles.label}>Movement</Text>
        <Segmented
          value={form.type}
          onChange={(v) => setField("type", v)}
          options={[
            { value: MovementType.APORTE, label: "Aporte" },
            { value: MovementType.RESGATE, label: "Resgate" },
            { value: MovementType.PROVENTO, label: "Provento" },
          ]}
        />
      </View>

      <TextField
        label="Amount"
        value={form.amount}
        onChangeText={(v) => setField("amount", v)}
        placeholder="0.00"
        keyboardType="decimal-pad"
        inputMode="decimal"
        large
      />

      <DateField label="Date" value={form.date} onChange={(v) => setField("date", v)} />

      <TextField
        label="Note (optional)"
        value={form.notes}
        onChangeText={(v) => setField("notes", v)}
        placeholder="e.g. Monthly buy"
        maxLength={500}
      />

      <View style={styles.field}>
        <Text style={styles.label}>Status</Text>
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
