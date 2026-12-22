"use client";

import Link from "next/link";
import { IconNews as News } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { APP_VERSION_LABEL, APP_VERSION_SHORT_LABEL } from "@/lib/app-version";

interface SidebarWhatsNewLinkProps {
  active: boolean;
  /** Icon-only rendering (the collapsed desktop rail): the label moves to the tooltip. */
  collapsed: boolean;
  /** A release the user has not opened the changelog since. */
  hasUnseen: boolean;
}

/** The changelog link at the foot of the sidebar: "What's new", the version, and a dot for unseen releases. */
export function SidebarWhatsNewLink({ active, collapsed, hasUnseen }: SidebarWhatsNewLinkProps) {
  const t = useTranslations("nav");

  return (
    <Link
      href="/changelog"
      aria-current={active ? "page" : undefined}
      title={`${t("whatsNew")} · ${APP_VERSION_LABEL}`}
      className={cn(
        "relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors md:py-1.5",
        active
          ? "bg-primary/10 font-semibold text-primary"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
        collapsed && "justify-center px-2",
      )}
    >
      <News aria-hidden className="h-5 w-5 shrink-0" />
      {collapsed ? (
        <span className="sr-only">{t("whatsNew")}</span>
      ) : (
        <>
          <span>{t("whatsNew")}</span>
          <span className="ml-auto text-xs font-normal tabular-nums">
            {APP_VERSION_SHORT_LABEL}
          </span>
        </>
      )}
      {hasUnseen && (
        <>
          <span
            aria-hidden
            className={cn(
              "h-1.5 w-1.5 shrink-0 rounded-full bg-primary",
              collapsed && "absolute right-2 top-2",
            )}
          />
          <span className="sr-only">{t("newUpdates")}</span>
        </>
      )}
    </Link>
  );
}
