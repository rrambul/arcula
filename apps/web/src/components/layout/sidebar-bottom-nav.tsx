"use client";

import Link from "next/link";
import {
  IconLayoutDashboard as LayoutDashboard,
  IconArrowsExchange as ArrowRightLeft,
  IconSparkles as Sparkles,
  IconPlus as Plus,
  IconDots as More,
} from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { NavItem } from "./sidebar-nav";

type BottomNavSlot = { kind: "link"; item: NavItem } | { kind: "add" } | { kind: "more" };

/** Five thumb-reach slots: two destinations, the quick-add FAB, one more destination, then "More". */
const bottomNavSlots: BottomNavSlot[] = [
  { kind: "link", item: { href: "/", labelKey: "dashboard", icon: LayoutDashboard } },
  { kind: "link", item: { href: "/transactions", labelKey: "transactions", icon: ArrowRightLeft } },
  { kind: "add" },
  { kind: "link", item: { href: "/chat", labelKey: "assistant", icon: Sparkles } },
  { kind: "more" },
];

interface SidebarBottomNavProps {
  pathname: string;
  hasUnseen: boolean;
  onQuickAdd: () => void;
  onOpenMore: () => void;
}

/** Mobile bottom navigation — top destinations always within thumb reach. */
export function SidebarBottomNav({
  pathname,
  hasUnseen,
  onQuickAdd,
  onOpenMore,
}: SidebarBottomNavProps) {
  const t = useTranslations("nav");

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex items-stretch justify-around border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      aria-label={t("bottomNav")}
    >
      {bottomNavSlots.map((slot) => {
        if (slot.kind === "add") {
          return (
            <button
              key="add"
              type="button"
              onClick={onQuickAdd}
              aria-label={t("quickAdd")}
              className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-xs font-medium text-muted-foreground"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                <Plus className="h-5 w-5" stroke={2.5} />
              </span>
              <span className="sr-only">{t("add")}</span>
            </button>
          );
        }
        if (slot.kind === "more") {
          return (
            <button
              key="more"
              type="button"
              onClick={onOpenMore}
              aria-label={t("more")}
              className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 py-2 text-center text-xs font-medium leading-tight text-muted-foreground"
            >
              <span className="relative">
                <More className="h-5 w-5" />
                {hasUnseen && (
                  <span
                    className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-primary ring-2 ring-card"
                    aria-hidden="true"
                  />
                )}
              </span>
              <span>{t("more")}</span>
            </button>
          );
        }
        const { item } = slot;
        const isActive = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 py-2 text-center text-xs font-medium leading-tight transition-colors",
              isActive ? "text-primary" : "text-muted-foreground",
            )}
          >
            <item.icon className="h-5 w-5" />
            <span>{t(item.labelKey)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
