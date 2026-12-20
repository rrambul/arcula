"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { IconMessageDots } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { FeedbackDialog } from "./feedback-dialog";

/**
 * Sidebar entry that opens the feedback dialog. Styled as the nav links around
 * it (same height, gap, weight and indent) so the account menu reads as one list.
 */
export function FeedbackMenuItem({ collapsed }: { collapsed?: boolean }) {
  const t = useTranslations("feedback");
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className={cn(
          "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          collapsed && "justify-center px-2",
        )}
        onClick={() => setOpen(true)}
        title={collapsed ? t("trigger") : undefined}
        aria-label={collapsed ? t("trigger") : undefined}
      >
        <IconMessageDots aria-hidden className="h-5 w-5 shrink-0" />
        {!collapsed && <span>{t("trigger")}</span>}
      </button>
      <FeedbackDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
