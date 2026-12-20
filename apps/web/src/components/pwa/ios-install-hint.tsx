"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { isIosSafari, isStandalone } from "@/lib/pwa/platform";
import { PwaNotice } from "./pwa-notice";

const DISMISS_KEY = "arcula:ios-install-dismissed";

/**
 * Safari on iOS has no install prompt: it only installs through Share > Add to
 * Home Screen, so this says how, once, until dismissed.
 */
export function IosInstallHint() {
  const t = useTranslations("pwa");
  const [show, setShow] = useState(false);

  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      /* storage blocked: show it */
    }
    setShow(
      !dismissed &&
        isIosSafari(navigator.userAgent, navigator.maxTouchPoints) &&
        !isStandalone(window),
    );
  }, []);

  function dismiss() {
    setShow(false);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  }

  if (!show) return null;
  return <PwaNotice title={t("iosTitle")} description={t("iosSteps")} onDismiss={dismiss} />;
}
