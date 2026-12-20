"use client";

import { useTranslations } from "next-intl";
import { IconMessageDots } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { ISSUES_URL } from "../lib/issues-url";

/**
 * Sidebar entry that opens the project's issue tracker in a new tab. Styled as
 * the nav links around it (same height, gap, weight and indent) so the account
 * menu reads as one list.
 */
export function FeedbackMenuItem({ collapsed }: { collapsed?: boolean }) {
  const t = useTranslations("feedback");

  return (
    <a
      href={ISSUES_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        collapsed && "justify-center px-2",
      )}
      title={collapsed ? t("trigger") : undefined}
      aria-label={collapsed ? t("trigger") : undefined}
    >
      <IconMessageDots aria-hidden className="h-5 w-5 shrink-0" />
      {!collapsed && <span>{t("trigger")}</span>}
    </a>
  );
}
