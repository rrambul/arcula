/**
 * Category / budget icon resolution.
 *
 * The UI renders a category's stored `icon` field directly as an emoji. Earlier
 * versions, however, seeded the default categories (and exposed an icon picker)
 * using Lucide icon *names* like "home" or "shopping-bag". Rendered as-is those
 * names print as raw text ("home", "shopping-bag") instead of a glyph.
 *
 * `resolveCategoryIcon` bridges the gap so existing data keeps working without a
 * data migration: emoji pass through untouched, known legacy names map to an
 * equivalent emoji, and anything else (an unknown legacy name) resolves to `null`
 * so callers fall back to the color dot rather than printing raw text.
 */

/** Legacy Lucide icon-name -> emoji. The default-seed names map to the same emoji
 * the seeds now use, so a previously-seeded account renders identically to a new one. */
const LEGACY_ICON_EMOJI: Readonly<Record<string, string>> = {
  // default seed categories (must match the emoji in constants.ts)
  home: "🏠",
  utensils: "🍔",
  car: "🚗",
  gamepad: "🎮",
  "gamepad-2": "🎮",
  heart: "🏥",
  book: "📚",
  "shopping-bag": "🛍️",
  ellipsis: "📦",
  briefcase: "💼",
  laptop: "💻",
  gift: "🎁",
  "trending-up": "📈",
  "trending-down": "📉",
  // other common finance icons offered by the previous Lucide picker
  "credit-card": "💳",
  "dollar-sign": "💵",
  banknote: "💵",
  wallet: "👛",
  "piggy-bank": "🐷",
  landmark: "🏦",
  building: "🏢",
  "shopping-cart": "🛒",
  truck: "🚚",
  bus: "🚌",
  fuel: "⛽",
  plane: "✈️",
  bike: "🚲",
  coffee: "☕",
  "graduation-cap": "🎓",
  shirt: "👕",
  pill: "💊",
  stethoscope: "🩺",
  dumbbell: "🏋️",
  music: "🎵",
  film: "🎬",
  smartphone: "📱",
  wifi: "📶",
  zap: "⚡",
  droplet: "🚿",
  flame: "🔥",
  dog: "🐶",
  cat: "🐱",
  receipt: "🧾",
  plus: "➕",
};

/** Whole string is printable ASCII (i.e. a Lucide *name*, not an emoji glyph). */
const IS_ASCII = /^[\x20-\x7E]+$/;

/**
 * Resolve a stored category/budget icon to what should be rendered.
 *
 * - An emoji (contains a non-ASCII glyph) is returned unchanged.
 * - A known legacy Lucide name maps to its emoji.
 * - An unknown legacy name (plain ASCII) resolves to `null` so the caller can fall
 *   back to a color dot instead of printing the raw name.
 * - `null` / `undefined` / empty resolves to `null`.
 */
export function resolveCategoryIcon(icon: string | null | undefined): string | null {
  if (!icon) return null;
  if (IS_ASCII.test(icon)) return LEGACY_ICON_EMOJI[icon] ?? null;
  return icon;
}
