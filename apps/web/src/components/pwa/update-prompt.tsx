"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { PwaNotice } from "./pwa-notice";

/** A new version is installed and waiting: reload into it when the user is ready. */
export function UpdatePrompt({ onReload }: { onReload: () => void }) {
  const t = useTranslations("pwa");
  return (
    <PwaNotice title={t("updateTitle")} description={t("updateDescription")}>
      <Button size="sm" onClick={onReload}>
        {t("reload")}
      </Button>
    </PwaNotice>
  );
}
