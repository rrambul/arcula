"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  IconBell as Bell,
  IconAlertTriangle as AlertTriangle,
  IconAlertCircle as AlertCircle,
  IconInfoCircle as Info,
  IconX as X,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { useNotifications, type NotificationSeverity } from "./use-notifications";

const SEVERITY_ICON: Record<NotificationSeverity, typeof Info> = {
  danger: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

const SEVERITY_COLOR: Record<NotificationSeverity, string> = {
  danger: "text-red-600 dark:text-red-400",
  warning: "text-amber-600 dark:text-amber-400",
  info: "text-blue-600 dark:text-blue-400",
};

export function NotificationBell({ collapsed = false }: { collapsed?: boolean }) {
  const t = useTranslations("notifications");
  const router = useRouter();
  const { notifications, dismiss } = useNotifications();
  const [open, setOpen] = useState(false);
  const count = notifications.length;

  function handleClick(href: string) {
    setOpen(false);
    router.push(href);
  }

  function handleClearAll() {
    notifications.forEach((n) => dismiss(n.signature));
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground w-full",
          collapsed && "justify-center px-2",
        )}
        aria-label={t("title")}
      >
        <span className="relative shrink-0">
          <Bell className="h-5 w-5" />
          {count > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
              {count > 9 ? "9+" : count}
            </span>
          )}
        </span>
        {!collapsed && <span>{t("title")}</span>}
      </button>

      {open && (
        <>
          {/* A mouse shortcut only: the bell button toggles the panel for keyboard users. */}
          <div role="presentation" className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute bottom-full left-0 z-50 mb-2 w-72 rounded-md border border-border bg-card p-2 shadow-lg">
            <div className="flex items-center justify-between px-2 py-1">
              <p className="text-xs font-semibold uppercase text-muted-foreground">{t("title")}</p>
              {count > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  {t("clearAll")}
                </button>
              )}
            </div>
            {count === 0 ? (
              <p className="px-2 py-4 text-center text-sm text-muted-foreground">{t("empty")}</p>
            ) : (
              <div className="max-h-80 space-y-1 overflow-y-auto">
                {notifications.map((n) => {
                  const Icon = SEVERITY_ICON[n.severity];
                  return (
                    <div
                      key={n.id}
                      className="group flex items-start gap-1 rounded-md hover:bg-accent"
                    >
                      <button
                        type="button"
                        onClick={() => handleClick(n.href)}
                        className="flex flex-1 items-start gap-2 rounded-md px-2 py-2 text-left text-sm"
                      >
                        <Icon
                          className={cn("mt-0.5 h-4 w-4 shrink-0", SEVERITY_COLOR[n.severity])}
                        />
                        <span>{t(n.messageKey, n.values)}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => dismiss(n.signature)}
                        aria-label={t("dismiss")}
                        className="mr-1 mt-1.5 shrink-0 rounded p-1 text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
