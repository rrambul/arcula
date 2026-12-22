"use client";

import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useFeatureToursEnabled, useGuideNudgesEnabled } from "@/features/guides";

export function SettingsTipsSection() {
  const t = useTranslations("settings");
  const nudges = useGuideNudgesEnabled();
  const tours = useFeatureToursEnabled();
  const toggles = [
    { id: "feature-tips", label: t("featureTips"), ...nudges },
    { id: "feature-tours", label: t("featureTours"), ...tours },
  ];

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <CardTitle as="h2" className="text-lg">
          {t("sections.tips")}
        </CardTitle>
        <CardDescription>{t("featureTipsDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="mt-auto space-y-2">
        {toggles.map(({ id, label, enabled, setEnabled }) => (
          <div
            key={id}
            className="flex items-center justify-between gap-4 rounded-md border border-border px-4 py-3"
          >
            <Label htmlFor={id} className="cursor-pointer">
              {label}
            </Label>
            <Switch id={id} checked={enabled} onCheckedChange={setEnabled} aria-label={label} />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
