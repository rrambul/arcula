"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useExportData } from "./use-profile";

/**
 * Exports everything the user has stored and saves it as one JSON file named
 * in the UI's language ("arcula-dados-2026-12-15.json"). Shared by the data
 * card and the delete-account dialog's "export first".
 */
export function useExportDownload() {
  const t = useTranslations("settings");
  const exportMutation = useExportData();

  function download() {
    exportMutation.mutate(undefined, {
      onSuccess: (data) => {
        const blob = new Blob([JSON.stringify(data, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = t("exportFileName", { date: new Date().toISOString().slice(0, 10) });
        a.click();
        URL.revokeObjectURL(url);
        toast.success(t("dataExported"));
      },
      onError: () => toast.error(t("exportFailed")),
    });
  }

  return { download, isPending: exportMutation.isPending };
}
