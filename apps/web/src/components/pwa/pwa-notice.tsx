"use client";

import { useTranslations } from "next-intl";
import { IconX as X } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/ui/logo";

/** The floating card the PWA notices share: install, iOS steps, new version. */
export function PwaNotice({
  title,
  description,
  children,
  onDismiss,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
  onDismiss?: () => void;
}) {
  const t = useTranslations("pwa");
  return (
    <div
      role="status"
      className="animate-fade-up fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 md:bottom-4 mx-auto flex max-w-md items-center gap-3 rounded-xl border border-border bg-card p-3 shadow-lg sm:left-auto sm:right-4"
    >
      <LogoMark className="h-9 w-9 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      {children}
      {onDismiss && (
        <Button size="icon" variant="ghost" onClick={onDismiss} aria-label={t("dismiss")}>
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
