"use client";

import { useTranslations } from "next-intl";
import { IconDownload as Download } from "@tabler/icons-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useExportDownload } from "../api/use-export-download";

/** Downloads everything the user has stored, as one JSON file. */
export function SettingsDataSection() {
  const t = useTranslations("settings");
  const exportData = useExportDownload();

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <CardTitle as="h2" className="text-lg">
          {t("dataExport")}
        </CardTitle>
        <CardDescription>{t("dataExportDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="mt-auto">
        <Button variant="outline" onClick={exportData.download} disabled={exportData.isPending}>
          <Download className="mr-2 h-4 w-4" />
          {exportData.isPending ? t("exporting") : t("exportData")}
        </Button>
      </CardContent>
    </Card>
  );
}
