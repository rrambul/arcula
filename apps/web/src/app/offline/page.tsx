"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/ui/logo";
import { Button } from "@/components/ui/button";

export default function OfflinePage() {
  const t = useTranslations("offline");
  const [reconnecting, setReconnecting] = useState(false);

  // Come back on our own as soon as the browser reports a connection, so the
  // user doesn't have to notice and press the button.
  useEffect(() => {
    function handleOnline() {
      setReconnecting(true);
      window.location.reload();
    }
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, []);

  function retry() {
    setReconnecting(true);
    window.location.reload();
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 p-6 text-center">
      <Logo />
      <div className="max-w-sm space-y-1">
        <h1 className="font-display text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </div>
      <Button onClick={retry} disabled={reconnecting}>
        {reconnecting ? t("reconnecting") : t("retry")}
      </Button>
      <p role="status" aria-live="polite" className="sr-only">
        {reconnecting ? t("reconnecting") : ""}
      </p>
    </div>
  );
}
