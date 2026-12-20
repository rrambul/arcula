"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { grantAnalyticsConsent, COOKIE_CONSENT_KEY as STORAGE_KEY } from "@/lib/analytics";

export function CookieConsent() {
  const t = useTranslations("legal");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(STORAGE_KEY)) setVisible(true);
    } catch {
      // localStorage unavailable (e.g. private mode) — don't block the app.
    }
  }, []);

  if (!visible) return null;

  const accept = () => {
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // ignore
    }
    grantAnalyticsConsent();
    setVisible(false);
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-50 p-4 sm:p-6 animate-fade-up"
      role="region"
      aria-label={t("cookieNoticeAria")}
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-lg sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {t("cookieText")}{" "}
          {/* A plain <a>: the privacy policy scrolls the document, and a client-side
              navigation would keep this page's <body> class (lib/route-shell.ts). */}
          <a href="/privacy" className="font-medium text-primary hover:underline">
            {t("cookieLearnMore")}
          </a>
        </p>
        <Button onClick={accept} size="sm" variant="outline" className="shrink-0">
          {t("cookieAccept")}
        </Button>
      </div>
    </div>
  );
}
