import { Text } from "react-native";

import { DeleteRowButton } from "@/components/delete-row-button";
import { makeFieldStyles } from "@/components/field-styles";
import { Button } from "@/components/ui";
import { useTranslations } from "@/lib/i18n";
import { useThemedStyles } from "@/lib/theme-context";

/** The error line, the save button and, when editing, the delete link. */
export function FormActions({
  editing,
  error,
  onSave,
  saving,
  canSave,
  onDelete,
  busy,
}: {
  editing: boolean;
  error: string | null;
  onSave: () => void;
  saving: boolean;
  canSave: boolean;
  onDelete: () => void;
  busy: boolean;
}) {
  const { styles } = useThemedStyles(makeFieldStyles);
  const t = useTranslations();
  return (
    <>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button
        label={t(editing ? "transactionForm.saveChanges" : "transactionForm.saveTransaction")}
        onPress={onSave}
        loading={saving}
        disabled={!canSave}
      />

      {editing && (
        <DeleteRowButton
          label={t("transactionForm.deleteTransaction")}
          onPress={onDelete}
          disabled={busy}
        />
      )}
    </>
  );
}
