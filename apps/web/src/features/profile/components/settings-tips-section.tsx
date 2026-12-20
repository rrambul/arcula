"use client";

import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useGuideNudgesEnabled } from "@/features/guides";

export function SettingsTipsSection() {
  const t = useTranslations("settings");
  const { enabled, setEnabled } = useGuideNudgesEnabled();

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <CardTitle as="h2" className="text-lg">
          {t("sections.tips")}
        </CardTitle>
        <CardDescription>{t("featureTipsDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="mt-auto">
        <div className="flex items-center justify-between gap-4 rounded-md border border-border px-4 py-3">
          <Label htmlFor="feature-tips" className="cursor-pointer">
            {t("featureTips")}
          </Label>
          <Switch
            id="feature-tips"
            checked={enabled}
            onCheckedChange={setEnabled}
            aria-label={t("featureTips")}
          />
        </div>
      </CardContent>
    </Card>
  );
}
