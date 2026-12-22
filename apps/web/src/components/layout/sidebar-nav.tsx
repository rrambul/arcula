"use client";

import { useEffect, useRef } from "react";
import { type Icon, IconPlus as Plus } from "@tabler/icons-react";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { GlobalSearchTrigger } from "./global-search-trigger";
import { SidebarNavLink } from "./sidebar-nav-link";

export interface NavItem {
  href: string;
  /** A `nav.*` i18n key. */
  labelKey: string;
  icon: Icon;
}

export interface NavGroup {
  /** A `nav.*` i18n key for the group heading. */
  labelKey: string;
  items: NavItem[];
}

interface SidebarNavProps {
  groups: NavGroup[];
  pathname: string;
  showLabels: boolean;
  onQuickAdd: () => void;
}

/** Search, the quick-add button and the grouped page links shared by the rail and the drawer. */
export function SidebarNav({ groups, pathname, showLabels, onQuickAdd }: SidebarNavProps) {
  const t = useTranslations("nav");
  const navRef = useRef<HTMLElement>(null);

  // On a short screen the current page can sit under the fade at the foot of
  // the list (Purchase lists is the last link of its group): bring it into view
  // whenever the route changes. "nearest" leaves a visible link where it is,
  // and the nav's scroll padding stops it above the fade, not under it.
  useEffect(() => {
    const active = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    active?.scrollIntoView({ block: "nearest" });
  }, [pathname]);

  return (
    <>
      {showLabels && (
        <div className="p-2">
          <GlobalSearchTrigger />
        </div>
      )}
      <div className="px-2 pt-2">
        <Button
          onClick={onQuickAdd}
          className={cn("w-full gap-2", showLabels ? "justify-start" : "justify-center px-2")}
          title={!showLabels ? t("quickAdd") : undefined}
        >
          <Plus className="h-4 w-4 shrink-0" stroke={2.5} />
          {showLabels && <span>{t("quickAdd")}</span>}
        </Button>
      </div>
      <nav
        ref={navRef}
        // The fade at the bottom says the list goes on below the fold on short
        // screens, where the last group sits hidden with no other cue. The one
        // at the top keeps a scrolled group label from running flush into the
        // "Quick add" button: it fades out over the top padding, so at rest
        // nothing is dimmed. Never squeezed below a few rows by an open
        // account fold.
        className="min-h-24 flex-1 scroll-py-8 space-y-3 overflow-y-auto px-2 pb-6 pt-3 [mask-image:linear-gradient(to_bottom,transparent,black_0.75rem,black_calc(100%-1.5rem),transparent)]"
        role="navigation"
        aria-label={t("mainNavAria")}
      >
        {groups.map((group) => (
          <div key={group.labelKey} className="space-y-1">
            {showLabels && (
              <p className="px-3 pb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {t(group.labelKey)}
              </p>
            )}
            {group.items.map((item) => (
              <SidebarNavLink
                key={item.href}
                href={item.href}
                icon={item.icon}
                label={t(item.labelKey)}
                // A page's own sub-pages (a purchase list's detail) keep it highlighted.
                active={pathname === item.href || pathname.startsWith(`${item.href}/`)}
                collapsed={!showLabels}
              />
            ))}
          </div>
        ))}
      </nav>
    </>
  );
}
