"use client";

import { usePathname } from "next/navigation";
import {
  IconLayoutDashboard as LayoutDashboard,
  IconArrowsExchange as ArrowRightLeft,
  IconCreditCard as CreditCard,
  IconTrendingUp as TrendingUp,
  IconTag as Tag,
  IconChevronLeft as ChevronLeft,
  IconChevronRight as ChevronRight,
  IconX as X,
  IconReceipt as Receipt,
  IconWallet as Wallet,
  IconShoppingBag as ShoppingBag,
  IconListCheck as ListCheck,
  IconChartPie as PieChart,
  IconSparkles as Sparkles,
  IconChartArrowsVertical as ChartLineUp,
  IconChartLine as ChartLine,
  IconUpload as Upload,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useAccountEmail } from "@/lib/use-account-email";
import { signOutAndLeave } from "@/lib/sign-out";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Logo } from "@/components/ui/logo";
import { useTranslations } from "next-intl";
import { useUnseenChangelog } from "@/features/changelog";
import { useProfile } from "@/features/profile";
import { useUiStore } from "@/lib/stores/ui-store";
import { SidebarNav } from "./sidebar-nav";
import type { NavGroup } from "./sidebar-nav";
import { SidebarAccountMenu } from "./sidebar-account-menu";
import { SidebarBottomNav } from "./sidebar-bottom-nav";

/**
 * The pages in the sidebar's main list, grouped Overview/Money/Plan; the Setup
 * group is `setupNavGroup` below. Register new pages here.
 */
export const navGroups: NavGroup[] = [
  {
    labelKey: "groupOverview" as const,
    items: [
      { href: "/", labelKey: "dashboard" as const, icon: LayoutDashboard },
      { href: "/chat", labelKey: "assistant" as const, icon: Sparkles },
      { href: "/review", labelKey: "review" as const, icon: ChartLineUp },
      { href: "/projection", labelKey: "projection" as const, icon: ChartLine },
    ],
  },
  {
    labelKey: "groupMoney" as const,
    items: [
      { href: "/transactions", labelKey: "transactions" as const, icon: ArrowRightLeft },
      { href: "/credit-cards", labelKey: "creditCards" as const, icon: CreditCard },
      { href: "/installments", labelKey: "installments" as const, icon: Receipt },
    ],
  },
  {
    labelKey: "groupPlan" as const,
    items: [
      { href: "/budget-groups", labelKey: "budgets" as const, icon: PieChart },
      { href: "/funds", labelKey: "funds" as const, icon: Wallet },
      { href: "/investments", labelKey: "investments" as const, icon: TrendingUp },
      { href: "/purchase-wishlist", labelKey: "wishlist" as const, icon: ShoppingBag },
      { href: "/purchase-lists", labelKey: "purchaseLists" as const, icon: ListCheck },
    ],
  },
];

/**
 * Pages set up once and visited rarely. They sit in the account fold at the
 * foot of the sidebar, with Settings, so the main groups fit a laptop screen
 * without scrolling. The fold opens on its own on one of these pages.
 */
export const setupNavGroup: NavGroup = {
  labelKey: "groupSetup" as const,
  items: [
    { href: "/categories", labelKey: "categories" as const, icon: Tag },
    { href: "/import", labelKey: "import" as const, icon: Upload },
  ],
};

/** True on a page whose link lives in the account fold (a setup page or Settings). */
function isFoldRoute(pathname: string): boolean {
  return [...setupNavGroup.items.map((item) => item.href), "/settings"].some(
    (href) => pathname === href || pathname.startsWith(`${href}/`),
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const openQuickAdd = useUiStore((s) => s.openQuickAdd);
  const queryClient = useQueryClient();
  const t = useTranslations("nav");
  const { hasUnseen } = useUnseenChangelog();
  const { data: profile } = useProfile();
  const email = useAccountEmail();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  // The account block (setup pages, settings, feedback, theme, sign out) is
  // rows of things you touch rarely, parked where vertical space is scarcest.
  // It starts folded so the nav above it keeps the room, except on one of its
  // own pages, whose link would otherwise be hidden.
  const [accountOpen, setAccountOpen] = useState(() => isFoldRoute(pathname));

  useEffect(() => {
    setMobileOpen(false);
    if (isFoldRoute(pathname)) setAccountOpen(true);
  }, [pathname]);

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  // The signed-in user's email is the fallback identity when no display name is set.
  const userName = profile?.displayName.trim() || email || t("yourAccount");

  const handleLogout = () => signOutAndLeave(queryClient);

  // Open the short new-transaction form over the current page (it lives in the layout).
  const handleQuickAdd = () => {
    setMobileOpen(false);
    openQuickAdd();
  };

  const showLabels = !collapsed || mobileOpen;

  const navContent = (
    <>
      <SidebarNav
        groups={navGroups}
        pathname={pathname}
        showLabels={showLabels}
        onQuickAdd={handleQuickAdd}
      />
      <SidebarAccountMenu
        setupGroup={setupNavGroup}
        pathname={pathname}
        showLabels={showLabels}
        open={accountOpen}
        onToggle={() => setAccountOpen((open) => !open)}
        userName={userName}
        hasUnseen={hasUnseen}
        onLogout={handleLogout}
      />
    </>
  );

  return (
    // A real element, not a fragment: with a bare fragment here the server and
    // the client render the logo's useId gradient ids differently, and the
    // dashboard logs a hydration mismatch. `contents` keeps it out of the layout.
    <div className="contents">
      {mobileOpen && (
        // A mouse shortcut only: keyboard and screen-reader users close the
        // drawer with its own close button, so the backdrop is not announced.
        <div
          role="presentation"
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Closed, the drawer is only moved off screen; `inert` takes its controls
          out of the tab order and the accessibility tree, or keyboard users would
          tab through twenty invisible links before reaching the page. */}
      <aside
        inert={!mobileOpen}
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-card transition-transform duration-200 md:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-border px-4">
          <Logo idPrefix="arcula-logo-drawer" />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileOpen(false)}
            aria-label={t("closeMenu")}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        {navContent}
      </aside>

      <aside
        className={cn(
          // The layout's frame sets the height; 100vh can be taller (see the layout).
          "hidden h-full flex-col border-r border-border bg-card transition-all duration-200 md:flex",
          collapsed ? "w-16" : "w-64",
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-border px-4">
          {!collapsed && <Logo idPrefix="arcula-logo-rail" />}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? t("expandSidebar") : t("collapseSidebar")}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        </div>
        {navContent}
      </aside>

      <SidebarBottomNav
        pathname={pathname}
        hasUnseen={hasUnseen}
        onQuickAdd={handleQuickAdd}
        onOpenMore={() => setMobileOpen(true)}
      />
    </div>
  );
}
