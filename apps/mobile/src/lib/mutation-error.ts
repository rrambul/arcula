import { Alert } from "react-native";

import { type Translator, useTranslations } from "@/lib/i18n";

/**
 * Tells the user a request failed: an alert with the error's message, or a
 * generic "check your connection" line when it has none.
 */
export function alertMutationError(t: Translator, error: unknown) {
  const message =
    error instanceof Error && error.message ? error.message : t("common.errorFallback");
  Alert.alert(t("common.errorTitle"), message);
}

/**
 * The `onError` for a fire-and-forget `mutate(...)`. The mobile app has no
 * global mutation error handler (most form screens catch their own error and
 * show it inline, so a global alert would show it twice); a call that shows
 * nothing itself passes this, or its failure goes unnoticed.
 */
export function useMutationErrorAlert(): (error: unknown) => void {
  const t = useTranslations();
  return (error) => alertMutationError(t, error);
}
