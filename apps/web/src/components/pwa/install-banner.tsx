"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { IconDownload as Download } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { PwaNotice } from "./pwa-notice";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "arcula:install-dismissed";

/** "Install Arcula", when the browser reports the app is installable (Chrome, Edge, Android). */
export function InstallBanner() {
  const t = useTranslations("pwa");
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    setHidden(sessionStorage.getItem(DISMISS_KEY) === "1");
    function onPrompt(e: Event) {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    }
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
  }

  function dismiss() {
    setHidden(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  }

  if (!deferred || hidden) return null;

  return (
    <PwaNotice title={t("title")} description={t("description")} onDismiss={dismiss}>
      <Button size="sm" onClick={install}>
        <Download className="mr-1.5 h-4 w-4" />
        {t("install")}
      </Button>
    </PwaNotice>
  );
}
