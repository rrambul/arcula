"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { IconFlask as FlaskConical, IconX as X } from "@tabler/icons-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { IS_BETA } from "@/lib/app-version";

const STORAGE_KEY = "arcula.beta-notice.dismissed";

export function BetaNotice() {
  const t = useTranslations("beta");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!IS_BETA) return;
    try {
      if (!localStorage.getItem(STORAGE_KEY)) setVisible(true);
    } catch {
      // localStorage unavailable (e.g. private mode) — don't block the app.
    }
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // ignore
    }
    setVisible(false);
  };

  return (
    <Alert className="mb-4 flex items-start gap-3 border-primary/30 bg-primary/5 text-foreground [&>svg]:static">
      <FlaskConical className="h-4 w-4 shrink-0 translate-y-0.5 text-primary" />
      <AlertDescription className="flex-1 text-muted-foreground">{t("notice")}</AlertDescription>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t("dismiss")}
        className="shrink-0 rounded-md p-0.5 text-muted-foreground transition-colors hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
    </Alert>
  );
}
