"use client";

import { useLocale } from "next-intl";
import { setCurrencyConfig } from "@arcula/shared-utils";
import { useProfile } from "@/features/profile";

/**
 * Configures the global currency formatter from the profile's currency and the
 * UI's language, so every `formatCurrency` call renders in both: "US$ 1.234,56"
 * in Portuguese, "R$1,234.56" in English. Applied on every change, BRL
 * included, so switching back to BRL takes effect at once.
 *
 * The config is set while this component renders, before its children do, so
 * their first render already formats right: no effect, no re-keyed remount of
 * the page. Setting it again with the same values changes nothing.
 */
export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const { data: profile } = useProfile();
  const locale = useLocale();
  const currency = profile?.currency ?? "BRL";

  // Browser only. On the server the formatter's module state is shared by every
  // request in flight, so one user's language would leak into another's page;
  // the server keeps the defaults. Nothing under this provider formats money on
  // the server: amounts come from queries that load in the browser.
  if (typeof window !== "undefined") setCurrencyConfig({ currency, locale });

  return <>{children}</>;
}
