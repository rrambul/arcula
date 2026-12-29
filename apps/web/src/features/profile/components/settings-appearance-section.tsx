"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { MONEY_PALETTES, useMoneyPalette } from "@/lib/money-palette";
import { SettingsPaletteOption } from "./settings-palette-option";

const THEMES = ["system", "light", "dark"] as const;

type ThemeChoice = (typeof THEMES)[number];

/**
 * The light or dark theme, with "follow my system" (the sidebar's button only
 * switches between the two), and the colours money has in charts and lists.
 * Both apply at once and are remembered by this browser.
 */
export function SettingsAppearanceSection() {
  const t = useTranslations("settings.appearance");
  const tTheme = useTranslations("theme");
  const { theme, setTheme } = useTheme();
  const [palette, setPalette] = useMoneyPalette();
  const [mounted, setMounted] = useState(false);

  // The server doesn't know the stored theme: show the default until mounted.
  useEffect(() => setMounted(true), []);
  const current: ThemeChoice =
    (mounted ? THEMES.find((option) => option === theme) : undefined) ?? "system";

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2" className="text-lg">
          {t("title")}
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <p className="text-sm font-medium">{t("theme")}</p>
          <SegmentedControl
            label={t("theme")}
            className="sm:max-w-sm"
            value={current}
            onChange={setTheme}
            options={THEMES.map((value) => ({ value, label: tTheme(value) }))}
          />
        </div>

        <fieldset className="min-w-0">
          <legend className="text-sm font-medium">{t("palette")}</legend>
          <p className="mt-1 text-xs text-muted-foreground">{t("paletteHint")}</p>
          <div className="mt-3 grid gap-3 lg:grid-cols-3">
            {MONEY_PALETTES.map((option) => (
              <SettingsPaletteOption
                key={option}
                palette={option}
                checked={option === palette}
                onSelect={setPalette}
              />
            ))}
          </div>
        </fieldset>
      </CardContent>
    </Card>
  );
}
