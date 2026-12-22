"use client";

import {
  IconChevronDown as ChevronDown,
  IconLogout as LogOut,
  IconSettings as Settings,
  IconLifebuoy as Lifebuoy,
} from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "@/features/notifications";
import { FeedbackMenuItem } from "@/features/feedback";
import { ThemeToggle } from "./theme-toggle";
import { SidebarNavLink } from "./sidebar-nav-link";
import { SidebarWhatsNewLink } from "./sidebar-whats-new-link";
import type { NavGroup } from "./sidebar-nav";

interface SidebarAccountMenuProps {
  /** The Setup pages, listed in the fold above Settings. */
  setupGroup: NavGroup;
  pathname: string;
  showLabels: boolean;
  open: boolean;
  onToggle: () => void;
  userName: string;
  hasUnseen: boolean;
  onLogout: () => void;
}

/**
 * The foot of the sidebar: notifications, help and what's new always in view,
 * then the account row that folds the setup pages, settings, feedback, theme
 * and sign out.
 */
export function SidebarAccountMenu({
  setupGroup,
  pathname,
  showLabels,
  open,
  onToggle,
  userName,
  hasUnseen,
  onLogout,
}: SidebarAccountMenuProps) {
  const t = useTranslations("nav");
  const userInitial = userName.charAt(0).toUpperCase();

  return (
    // Scrolls on its own only when an open fold no longer fits a short screen.
    <div className="space-y-1 overflow-y-auto border-t border-border p-2">
      {/* Notifications, help and what's new stay out of the fold: a badge
          nobody can see is no badge, and help nobody can find is no help. The
          account row sits right above the fold it opens. */}
      <NotificationBell collapsed={!showLabels} />
      <SidebarNavLink
        href="/learn"
        icon={Lifebuoy}
        label={t("learn")}
        active={pathname === "/learn"}
        collapsed={!showLabels}
      />
      <SidebarWhatsNewLink
        active={pathname === "/changelog"}
        collapsed={!showLabels}
        hasUnseen={hasUnseen}
      />
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        // Named for what it opens rather than by the user's name/email: the
        // name is right there as text, and a raw email is a poor button label.
        aria-label={t("accountMenu")}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-md px-3 py-2 transition-colors hover:bg-accent",
          !showLabels && "justify-center px-2",
        )}
        title={!showLabels ? userName : undefined}
      >
        <span
          aria-hidden
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
        >
          {userInitial}
        </span>
        {showLabels && (
          <>
            <span className="truncate text-sm font-medium">{userName}</span>
            <ChevronDown
              aria-hidden
              className={cn(
                "ml-auto h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                open && "rotate-180",
              )}
            />
          </>
        )}
      </button>
      {open && (
        <div className="space-y-1">
          {showLabels && (
            <p className="px-3 pb-1 pt-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {t(setupGroup.labelKey)}
            </p>
          )}
          {setupGroup.items.map((item) => (
            <SidebarNavLink
              key={item.href}
              href={item.href}
              icon={item.icon}
              label={t(item.labelKey)}
              active={pathname === item.href || pathname.startsWith(`${item.href}/`)}
              collapsed={!showLabels}
            />
          ))}
          <SidebarNavLink
            href="/settings"
            icon={Settings}
            label={t("settings")}
            active={pathname === "/settings"}
            collapsed={!showLabels}
          />
          <FeedbackMenuItem collapsed={!showLabels} />
          <ThemeToggle collapsed={!showLabels} className="mx-auto" />
          <Button
            variant="ghost"
            className={cn("w-full justify-start gap-3", !showLabels && "justify-center px-2")}
            // The collapsed rail hides the text, so the icon needs a name.
            aria-label={!showLabels ? t("logout") : undefined}
            onClick={onLogout}
          >
            <LogOut aria-hidden className="h-5 w-5 shrink-0" />
            {showLabels && <span>{t("logout")}</span>}
          </Button>
        </div>
      )}
    </div>
  );
}
