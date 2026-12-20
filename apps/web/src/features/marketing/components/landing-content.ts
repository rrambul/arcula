import type { useTranslations } from "next-intl";
// See landing-page.tsx for why the icons come from the SSR build and state their own weight.
import {
  IconChartBar,
  IconChartArrowsVertical,
  IconChartPie,
  IconMessageDots,
  IconDownload,
  IconWorld,
  IconActivityHeartbeat,
  IconActivity,
  IconReceipt,
  IconScan,
  IconShieldCheck,
  IconTag,
  IconToggleLeft,
  IconTrendingUp,
} from "@tabler/icons-react";

/** The landing page's translator, passed down so the Server Component resolves it once. */
export type LandingTranslate = ReturnType<typeof useTranslations>;

/* ─── Static data ────────────────────────────────────────── */

export const AI_FEATURES = [
  { Icon: IconTag, key: "aiCat" },
  { Icon: IconChartArrowsVertical, key: "aiInsights" },
  { Icon: IconActivityHeartbeat, key: "aiHealth" },
  { Icon: IconActivity, key: "aiAnomaly" },
  { Icon: IconTrendingUp, key: "aiCashflow" },
  { Icon: IconChartPie, key: "aiBudget" },
  { Icon: IconScan, key: "aiReceipt" },
  { Icon: IconMessageDots, key: "aiChat" },
] as const;

export const PRIVACY = [
  { Icon: IconShieldCheck, key: "privacyBank" },
  { Icon: IconToggleLeft, key: "privacyAi" },
  { Icon: IconDownload, key: "privacyExport" },
] as const;

export const BRAZIL = [
  { Icon: IconChartBar, key: "brazilBenchmark" },
  { Icon: IconReceipt, key: "brazilParcelas" },
  { Icon: IconWorld, key: "brazilCurrency" },
] as const;

/** Kept in sync with the FAQPage JSON-LD in `app/welcome/page.tsx`. */
export const FAQ_NUMBERS = [1, 2, 3, 4, 5] as const;
