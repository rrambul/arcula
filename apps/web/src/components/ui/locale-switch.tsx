"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/config";
import { setLocaleCookie } from "@/lib/locale-cookie";
import { cn } from "@/lib/utils";

/** Each language names itself, so a reader of either can find their own. */
const OPTIONS: { locale: Locale; short: string; name: string }[] = [
  { locale: "pt-BR", short: "PT", name: "Português (Brasil)" },
  { locale: "en", short: "EN", name: "English" },
];

/**
 * A compact PT / EN switch for pages a visitor sees before signing in, where
 * the Settings language card is out of reach. It saves the cookie and
 * re-renders the page on the server in the new language.
 */
export function LocaleSwitch({ className }: { className?: string }) {
  const t = useTranslations("common");
  const current = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function choose(locale: Locale) {
    if (locale === current) return;
    setLocaleCookie(locale);
    startTransition(() => router.refresh());
  }

  return (
    <div
      role="group"
      aria-label={t("language")}
      aria-busy={pending || undefined}
      className={cn("inline-flex rounded-lg bg-muted p-0.5", className)}
    >
      {OPTIONS.map((option) => (
        <button
          key={option.locale}
          type="button"
          lang={option.locale}
          // Starts with the visible text, so a voice command "PT" still finds it.
          aria-label={`${option.short}, ${option.name}`}
          title={option.name}
          aria-pressed={option.locale === current}
          onClick={() => choose(option.locale)}
          className="h-10 min-w-11 rounded-md px-2.5 text-xs font-semibold tracking-wide text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm sm:h-9"
        >
          {option.short}
        </button>
      ))}
    </div>
  );
}
