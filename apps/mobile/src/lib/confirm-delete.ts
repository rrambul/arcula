import { Alert } from "react-native";

import type { Translator } from "@/lib/i18n";

/**
 * A button handler. It may be async: the alert ignores what it returns, so an
 * async handler must catch its own errors (every caller shows them inline).
 */
type ConfirmHandler = () => void | Promise<void>;

/**
 * Asks before a delete: an alert with the row's own title and message, a
 * Cancel button and a destructive Delete button that runs `onConfirm`.
 * Screens that still use English literals leave the labels at their defaults.
 */
export function confirmDelete({
  title,
  message,
  onConfirm,
  cancelLabel = "Cancel",
  confirmLabel = "Delete",
}: {
  title: string;
  message: string;
  onConfirm: ConfirmHandler;
  cancelLabel?: string;
  confirmLabel?: string;
}) {
  Alert.alert(title, message, [
    { text: cancelLabel, style: "cancel" },
    { text: confirmLabel, style: "destructive", onPress: () => void onConfirm() },
  ]);
}

/**
 * Asks before deleting a transaction. Pass `onDeleteSeries` for a recurring one
 * to offer "this one" or the whole series; an installment parcela warns that
 * the whole purchase goes.
 */
export function confirmDeleteTransaction({
  t,
  installment,
  onDeleteOne,
  onDeleteSeries,
}: {
  t: Translator;
  installment: boolean;
  onDeleteOne: ConfirmHandler;
  onDeleteSeries?: ConfirmHandler;
}) {
  if (onDeleteSeries) {
    Alert.alert(
      t("transactionForm.deleteRecurringTitle"),
      t("transactionForm.deleteRecurringMessage"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("transactionForm.deleteThisOne"),
          style: "destructive",
          onPress: () => void onDeleteOne(),
        },
        {
          text: t("transactionForm.deleteAllRecurring"),
          style: "destructive",
          onPress: () => void onDeleteSeries(),
        },
      ],
    );
    return;
  }
  confirmDelete({
    title: t(
      installment ? "transactionForm.deleteInstallmentTitle" : "transactionForm.deleteTitle",
    ),
    message: t(
      installment ? "transactionForm.deleteInstallmentMessage" : "transactionForm.deleteMessage",
    ),
    onConfirm: onDeleteOne,
    cancelLabel: t("common.cancel"),
    confirmLabel: t("common.delete"),
  });
}
