"use client";

import { useTranslations } from "next-intl";
import { IconFlask as FlaskConical, IconX as X } from "@tabler/icons-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { IS_BETA } from "@/lib/app-version";
import { createPersistedValue, usePersistedValue } from "@/lib/stores/persisted-store";

/**
 * Dismissed once, gone on every page and every visit in this browser (and in
 * its other tabs at once). Keeps the key and the "1" it always stored.
 */
const dismissedStore = createPersistedValue<boolean>({
  key: "arcula.beta-notice.dismissed",
  initial: false,
  parse: (raw) => raw !== "",
  serialize: (dismissed) => (dismissed ? "1" : ""),
});

export function BetaNotice() {
  const t = useTranslations("beta");
  const [dismissed, setDismissed] = usePersistedValue(dismissedStore);
  // Before localStorage is read, "not dismissed" is only the default: wait, or
  // the banner flashes on every page load for someone who dismissed it.
  const hydrated = dismissedStore((s) => s.hydrated);

  if (!IS_BETA || !hydrated || dismissed) return null;

  return (
    // Compact on phones (one short line), where every row of height counts.
    // The icon sits in a span: the Alert's `>svg` rules would pad the button.
    <Alert className="mb-4 flex items-center gap-2 border-primary/30 bg-primary/5 px-3 py-2 text-foreground sm:items-start sm:gap-3 sm:p-4">
      <span aria-hidden className="shrink-0 text-primary sm:translate-y-0.5">
        <FlaskConical className="h-4 w-4" />
      </span>
      <AlertDescription className="flex-1 text-xs text-muted-foreground sm:text-sm">
        <span className="sm:hidden">{t("noticeShort")}</span>
        <span className="hidden sm:inline">{t("notice")}</span>
      </AlertDescription>
      {/* A 24px target (44px under touch) around the 16px icon; the negative
          margin keeps the banner as tall as its text. */}
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label={t("dismiss")}
        className="-m-1 grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:-m-3.5 pointer-coarse:size-11"
      >
        <X className="h-4 w-4" />
      </button>
    </Alert>
  );
}
