"use client";

import Link from "next/link";
import type { Icon } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

interface SidebarNavLinkProps {
  href: string;
  icon: Icon;
  label: string;
  active: boolean;
  /** Icon-only rendering (the collapsed desktop rail): the label moves to the tooltip. */
  collapsed: boolean;
}

/** One destination in the sidebar's nav list or account menu. */
export function SidebarNavLink({
  href,
  icon: NavIcon,
  label,
  active,
  collapsed,
}: SidebarNavLinkProps) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        // A little shorter on the desktop rail (md:py-1.5), so every main group
        // fits a 1440×900 screen; the phone drawer keeps the taller rows.
        "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors md:py-1.5",
        active
          ? // A tint, not the solid fill of the "Quick add" button above it, so the
            // current page doesn't read as a second primary action.
            "bg-primary/10 font-semibold text-primary"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
        collapsed && "justify-center px-2",
      )}
      title={collapsed ? label : undefined}
    >
      <NavIcon className="h-5 w-5 shrink-0" />
      {!collapsed && <span>{label}</span>}
    </Link>
  );
}
