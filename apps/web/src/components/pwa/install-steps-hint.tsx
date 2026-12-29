"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { installSteps, isStandalone, type InstallSteps } from "@/lib/pwa/platform";
import { PwaNotice } from "./pwa-notice";

// The key from when only iOS had this hint: whoever dismissed it stays dismissed.
const DISMISS_KEY = "arcula:ios-install-dismissed";

/**
 * Browsers on iOS, and Firefox on Android, have no install prompt: they only
 * install from their own menu, so this says how, once, until dismissed.
 */
export function InstallStepsHint() {
  const t = useTranslations("pwa");
  const [steps, setSteps] = useState<InstallSteps | null>(null);

  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      /* storage blocked: show it */
    }
    if (dismissed || isStandalone(window)) return;
    setSteps(installSteps(navigator.userAgent, navigator.maxTouchPoints));
  }, []);

  function dismiss() {
    setSteps(null);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  }

  if (!steps) return null;
  return (
    <PwaNotice
      title={t("title")}
      description={t(steps === "share" ? "shareSteps" : "menuSteps")}
      onDismiss={dismiss}
    />
  );
}
