"use client";

import { useTranslations } from "next-intl";
import { IconBrandGoogleDrive as GoogleDriveLogo } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";

/** Shown before the user has connected: what the sync does, and the button that starts it. */
export function GoogleDriveConnectPrompt({
  onConnect,
  isPending,
}: {
  onConnect: () => void;
  isPending: boolean;
}) {
  const t = useTranslations("googleDrive");
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{t("notConnected")}</p>
      <Button onClick={onConnect} disabled={isPending}>
        <GoogleDriveLogo className="mr-2 h-4 w-4" />
        {isPending ? t("connecting") : t("connect")}
      </Button>
    </div>
  );
}
