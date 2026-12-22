"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import type { Locale } from "@/i18n/config";
import { setLocaleCookie } from "@/lib/locale-cookie";
import { useApplyCategoryLanguage } from "@/features/categories";

/** Each language names itself, so a reader of either can find their own. */
const OPTIONS: { locale: Locale; labelKey: "languagePortuguese" | "languageEnglish" }[] = [
  { locale: "pt-BR", labelKey: "languagePortuguese" },
  { locale: "en", labelKey: "languageEnglish" },
];

/**
 * The UI language as a two-way switch: the current one is pressed, not a
 * solid button that reads as an action. Choosing the other saves the cookie,
 * renames the categories the app named into it (and refetches what shows
 * them), and renders the page again on the server, without a full reload.
 */
export function SettingsLanguageSection() {
  const t = useTranslations("settings");
  const current = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const applyCategoryLanguage = useApplyCategoryLanguage();

  function choose(locale: Locale) {
    if (locale === current) return;
    setLocaleCookie(locale);
    startTransition(async () => {
      await applyCategoryLanguage(locale);
      router.refresh();
    });
  }

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <CardTitle as="h2" className="text-lg">
          {t("language")}
        </CardTitle>
        <CardDescription>{t("languageDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="mt-auto">
        <div
          role="group"
          aria-label={t("language")}
          aria-busy={pending || undefined}
          className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1"
        >
          {OPTIONS.map((option) => (
            <button
              key={option.locale}
              type="button"
              lang={option.locale}
              aria-pressed={option.locale === current}
              onClick={() => choose(option.locale)}
              className="h-10 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
            >
              {t(option.labelKey)}
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
