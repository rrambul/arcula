/**
 * Spending tiers for wishlist items — an axis independent of the SHORT_TERM /
 * LONG_TERM horizon (which the API stores in the confusingly-named `category`
 * field). Surfaced in the UI as "Category".
 */
export type WishlistTier = "ESSENTIAL" | "QUALITY_OF_LIFE" | "LUXURY";

/** Fixed display order — never cycled, never reordered per data. */
export const TIER_ORDER: readonly WishlistTier[] = [
  "ESSENTIAL",
  "QUALITY_OF_LIFE",
  "LUXURY",
] as const;

/**
 * Categorical hues drawn from the app's chart palette (see charts/chart-utils).
 * Validated for CVD separation; identity is always reinforced with a legend and
 * direct labels, never color alone.
 */
export const TIER_COLORS: Record<WishlistTier, string> = {
  ESSENTIAL: "#14b8a6",
  QUALITY_OF_LIFE: "#f59e0b",
  LUXURY: "#8b5cf6",
};

/** i18n keys under the `wishlist` namespace for each tier label. */
export const TIER_LABEL_KEY: Record<WishlistTier, string> = {
  ESSENTIAL: "tierEssential",
  QUALITY_OF_LIFE: "tierQualityOfLife",
  LUXURY: "tierLuxury",
};

/** Coerce an unknown/legacy value to a valid tier, defaulting to ESSENTIAL. */
export function normalizeTier(value: unknown): WishlistTier {
  return TIER_ORDER.includes(value as WishlistTier) ? (value as WishlistTier) : "ESSENTIAL";
}
