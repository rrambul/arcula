"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { IconDownload as Download, IconX as X } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/ui/logo";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "arcula:install-dismissed";

/**
 * Registers the service worker and surfaces a tasteful "Install Arcula"
 * banner when the browser reports the app is installable.
 */
export function Pwa() {
  const t = useTranslations("pwa");
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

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
    <div className="animate-fade-up fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-md items-center gap-3 rounded-xl border border-border bg-card p-3 shadow-lg sm:left-auto sm:right-4">
      <LogoMark className="h-9 w-9 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{t("title")}</p>
        <p className="text-xs text-muted-foreground">{t("description")}</p>
      </div>
      <Button size="sm" onClick={install}>
        <Download className="mr-1.5 h-4 w-4" />
        {t("install")}
      </Button>
      <Button size="icon" variant="ghost" onClick={dismiss} aria-label={t("dismiss")}>
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
