"use client";

import { useFormatter, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/**
 * "Generated 14/12, 10:05" under an AI result. Results are kept per browser
 * and come back days later, so the date tells a stale reading from a fresh
 * one. Renders nothing for a missing or unreadable date.
 */
export function AiGeneratedAt({ value, className }: { value?: string; className?: string }) {
  const t = useTranslations("common");
  const format = useFormatter();
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  return (
    <span className={cn("text-xs text-muted-foreground", className)}>
      {t("generatedAt", {
        date: format.dateTime(date, {
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        }),
      })}
    </span>
  );
}
