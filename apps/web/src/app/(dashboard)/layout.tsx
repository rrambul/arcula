"use client";

import { Sidebar } from "@/components/layout/sidebar";
import { GlobalSearch } from "@/components/layout/global-search";
import { CurrencyProvider } from "@/components/providers/currency-provider";
import { MoneyPaletteSync } from "@/components/providers/money-palette-sync";
import { OnboardingGate } from "@/features/onboarding";
import { GuideDeepLink, TourProvider } from "@/features/guides";
import { BetaNotice } from "@/components/beta-notice";
import { Pwa } from "@/components/pwa/pwa";
import { AiDataNotice } from "@/features/ai-status";
import { NewTransactionDialog } from "@/features/transactions";
import { useTranslations } from "next-intl";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations("nav");
  return (
    <TourProvider>
      {/* Pinned to the viewport (fixed inset-0), not h-screen: a phone's home
          screen app with the default status bar sits below it, yet iOS still
          counts 100vh from the top of the screen. The frame then ran past the
          bottom, and the chat's composer hid behind the bottom nav. The nav is
          fixed too, so both measure the same box. */}
      <div className="fixed inset-0 flex overflow-hidden">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:shadow-lg"
        >
          {t("skipToContent")}
        </a>
        <Sidebar />
        {/* A page marked `data-fill-height` (the chat) fills what is left of the
            screen instead of growing with its content; every other page stays
            in plain block flow. The bottom padding clears the phone nav, which
            shows up to md. Phones have no top bar (the drawer opens from the
            bottom nav's "More"), so the top padding is only breathing room plus
            the notch; it grows to clear the offline banner while that shows. */}
        <main
          id="main-content"
          className="flex-1 overflow-x-hidden overflow-y-auto px-4 pb-20 pt-[calc(1rem+env(safe-area-inset-top))] has-[[data-fill-height]]:flex has-[[data-fill-height]]:flex-col md:p-6 [body:has([data-offline-banner])_&]:pt-[calc(2.75rem+env(safe-area-inset-top))]"
        >
          <CurrencyProvider>
            <BetaNotice />
            <OnboardingGate>
              {/* Next's page element carries no key, so as one of two siblings
                  React logs "each child in a list needs a key". The fragment
                  gives the pair two elements created here instead. */}
              <>{children}</>
              <NewTransactionDialog />
            </OnboardingGate>
          </CurrencyProvider>
        </main>
        {/* One search dialog and one ⌘K listener for the whole app. */}
        <GlobalSearch />
        <Pwa />
        <MoneyPaletteSync />
        <AiDataNotice />
        <GuideDeepLink />
      </div>
    </TourProvider>
  );
}
