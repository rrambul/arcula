"use client";

import { useTranslations } from "next-intl";
import { IconTrash as Trash2 } from "@tabler/icons-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function SettingsDangerSection({ onDeleteClick }: { onDeleteClick: () => void }) {
  const t = useTranslations("settings");
  return (
    <Card className="flex h-full flex-col border-destructive/50 bg-destructive/[0.03]">
      <CardHeader>
        {/* red-700, not the destructive token: on the tinted card the token is under 4.5:1. */}
        <CardTitle as="h2" className="text-lg text-red-700 dark:text-red-400">
          {t("dangerZone")}
        </CardTitle>
        <CardDescription>{t("dangerZoneDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="mt-auto">
        <Button variant="destructive" onClick={onDeleteClick}>
          <Trash2 className="mr-2 h-4 w-4" />
          {t("deleteAccount")}
        </Button>
      </CardContent>
    </Card>
  );
}
