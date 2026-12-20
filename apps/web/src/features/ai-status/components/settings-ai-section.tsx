"use client";

import { useTranslations } from "next-intl";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAiStatus } from "../api/use-ai-status";

/** Settings: whether AI is on, which provider and models, and whether data leaves the server. */
export function SettingsAiSection() {
  const t = useTranslations("aiStatus");
  const { data: status, isLoading } = useAiStatus();

  const rows: [string, string][] = status?.enabled
    ? [
        [t("provider"), status.provider === "anthropic" ? "Anthropic" : t("openaiCompatible")],
        [t("endpoint"), status.endpoint ?? ""],
        [t("where"), status.local ? t("whereLocal") : t("whereRemote")],
        [t("modelFast"), status.models.fast ?? ""],
        [t("modelSmart"), status.models.smart ?? ""],
        [t("modelVision"), status.models.vision ?? t("noVision")],
      ]
    : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2" className="text-lg">
          {t("title")}
        </CardTitle>
        <CardDescription>
          {isLoading ? t("loading") : status?.enabled ? t("on") : t("off")}
        </CardDescription>
      </CardHeader>
      {rows.length > 0 && (
        <CardContent>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            {rows.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="break-all font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      )}
    </Card>
  );
}
