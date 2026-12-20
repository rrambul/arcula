"use client";

import { useTheme } from "next-themes";
import { IconMoon as Moon, IconSun as Sun } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

/**
 * Switches between the light and dark theme. `collapsed` is the icon-only
 * button (the collapsed sidebar rail and the public page headers); the default
 * is the sidebar's full-width row with the theme it switches to as text.
 */
export function ThemeToggle({
  collapsed = false,
  className,
}: {
  collapsed?: boolean;
  /** Extra classes for the icon-only button (the sidebar rail centers it). */
  className?: string;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  const t = useTranslations("theme");
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === "dark";
  const ThemeIcon = isDark ? Sun : Moon;
  const label = isDark ? t("light") : t("dark");

  if (collapsed) {
    return (
      <Button
        variant="ghost"
        size="icon"
        className={className}
        disabled={!mounted}
        onClick={() => setTheme(isDark ? "light" : "dark")}
        // Icon only, so the button needs a name.
        aria-label={t("toggleTheme")}
        title={mounted ? label : undefined}
      >
        <ThemeIcon className="h-5 w-5 shrink-0" />
      </Button>
    );
  }

  return (
    <Button
      variant="ghost"
      className="w-full justify-start gap-3"
      // Before mount the theme is unknown: the row keeps its size (no layout
      // shift) and waits. Once mounted its visible text names it, so the
      // aria-label is only for the wait.
      disabled={!mounted}
      aria-label={mounted ? undefined : t("toggleTheme")}
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      <ThemeIcon className="h-5 w-5 shrink-0" />
      <span className={mounted ? undefined : "invisible"}>{label}</span>
    </Button>
  );
}
