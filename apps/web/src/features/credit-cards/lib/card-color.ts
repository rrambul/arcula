/** Colour math behind the credit card tiles: the gradient and legible ink over a card's colour. */

/** Ink (--foreground #15171c): a new card's colour, and the tile of a card without one. */
export const FALLBACK_COLOR = "#15171c";

export type RGB = [number, number, number];

/** Parse a #rrggbb hex into an RGB triple, falling back to the ink default. */
export function parseHex(hex: string | null): RGB {
  const match = hex ? /^#?([0-9a-fA-F]{6})$/.exec(hex.trim()) : null;
  const digits = match?.[1];
  if (!digits) return [21, 23, 28];
  const int = parseInt(digits, 16);
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
}

export const clampChannel = (n: number) => Math.min(255, Math.max(0, Math.round(n)));

/** Mix a color toward white (amount > 0) or black (amount < 0) by |amount|, as RGB. */
export function mixRgb([r, g, b]: RGB, amount: number): RGB {
  const target = amount > 0 ? 255 : 0;
  const p = Math.abs(amount);
  return [
    clampChannel(r + (target - r) * p),
    clampChannel(g + (target - g) * p),
    clampChannel(b + (target - b) * p),
  ];
}

/** Mix a color toward white (amount > 0) or black (amount < 0) by |amount|. */
export function mix(rgb: RGB, amount: number): string {
  const [r, g, b] = mixRgb(rgb, amount);
  return `rgb(${r}, ${g}, ${b})`;
}

/** Perceived luminance (0–1): a quick "is this a light colour" measure. */
export function luminance([r, g, b]: RGB): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/** WCAG 2 relative luminance (0–1), from linearised sRGB channels. */
export function relativeLuminance(rgb: RGB): number {
  const [r, g, b] = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as RGB;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio (1–21) between two colours. */
export function contrastRatio(a: RGB, b: RGB): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** `top` painted at `alpha` over `bottom`, as the browser composites a translucent colour. */
export function composite(top: RGB, alpha: number, bottom: RGB): RGB {
  return [
    clampChannel(top[0] * alpha + bottom[0] * (1 - alpha)),
    clampChannel(top[1] * alpha + bottom[1] * (1 - alpha)),
    clampChannel(top[2] * alpha + bottom[2] * (1 - alpha)),
  ];
}

const WHITE: RGB = [255, 255, 255];
const BLACK: RGB = [0, 0, 0];
/** neutral-900, the dark ink. */
const DARK_INK: RGB = [23, 23, 23];
/** The faintest ink on the tile (labels, brand, billing days) is the ink at 80%. */
const FAINT_ALPHA = 0.8;
/** Body text contrast (WCAG AA). */
export const MIN_CONTRAST = 4.5;

/** The gradient's three shades: lighter, about the colour, darker. */
const GRADIENT_STEPS = [0.12, -0.04, -0.34] as const;

/**
 * Translucent bands laid under the tile's text, weakest first, when the ink
 * alone can't reach 4.5:1 over every shade of the gradient (an orange or a
 * mid green is too light for white and too dark for black). Literal class
 * names, so Tailwind generates them.
 */
const DARK_BANDS = [
  { alpha: 0.25, className: "bg-black/25" },
  { alpha: 0.4, className: "bg-black/40" },
  { alpha: 0.55, className: "bg-black/55" },
] as const;
const LIGHT_BANDS = [
  { alpha: 0.4, className: "bg-white/40" },
  { alpha: 0.55, className: "bg-white/55" },
  { alpha: 0.7, className: "bg-white/70" },
] as const;

/** The lowest contrast the faint ink reaches over any of the backdrops. */
function faintContrast(ink: RGB, backdrops: RGB[]): number {
  return Math.min(...backdrops.map((bg) => contrastRatio(composite(ink, FAINT_ALPHA, bg), bg)));
}

interface InkFit {
  /** 0 when the ink reads on its own; 1.. the band it needs; Infinity when none is enough. */
  level: number;
  band: string | null;
  contrast: number;
}

/** How much help an ink needs to reach 4.5:1 over every shade of the gradient. */
function inkFit(
  ink: RGB,
  stops: RGB[],
  bands: readonly { alpha: number; className: string }[],
  overlay: RGB,
): InkFit {
  const plain = faintContrast(ink, stops);
  if (plain >= MIN_CONTRAST) return { level: 0, band: null, contrast: plain };
  let last: InkFit = { level: Number.POSITIVE_INFINITY, band: null, contrast: plain };
  for (const [index, option] of bands.entries()) {
    const contrast = faintContrast(
      ink,
      stops.map((stop) => composite(overlay, option.alpha, stop)),
    );
    if (contrast >= MIN_CONTRAST) return { level: index + 1, band: option.className, contrast };
    last = { level: Number.POSITIVE_INFINITY, band: option.className, contrast };
  }
  return last;
}

export interface CardPalette {
  /** Whether the card colour is light enough to need dark ink. */
  isLight: boolean;
  /** The diagonal gradient painted over the card colour. */
  gradient: string;
  ink: string;
  inkSoft: string;
  inkFaint: string;
  /** Classes of the menu button over the card. */
  control: string;
  /** A band under the text when the ink alone is not legible enough; null when it is. */
  band: string | null;
  /** The lowest contrast of the faintest text over the gradient (and band), for tests. */
  contrast: number;
}

/**
 * Everything the tile derives from the card's colour. The ink is whichever of
 * white and near-black reads over every shade of the gradient, measured as a
 * WCAG contrast ratio (not a perceived-brightness cut-off, which put white on
 * orange at 2.9:1). When neither reaches 4.5:1 alone, the text sits on a band,
 * and the ink is the one that needs the lighter band.
 */
export function cardPalette(color: string | null): CardPalette {
  const rgb = parseHex(color);
  const stops = GRADIENT_STEPS.map((step) => mixRgb(rgb, step));
  const dark = inkFit(DARK_INK, stops, LIGHT_BANDS, WHITE);
  const white = inkFit(WHITE, stops, DARK_BANDS, BLACK);
  // The ink that needs the lighter band (none at all, ideally); on a tie, white,
  // which keeps a saturated card (an Itaú orange) looking like itself.
  const isLight = dark.level < white.level;
  const { band, contrast } = isLight ? dark : white;

  const [s0, s1, s2] = GRADIENT_STEPS;
  return {
    isLight,
    gradient: `linear-gradient(135deg, ${mix(rgb, s0)} 0%, ${mix(rgb, s1)} 48%, ${mix(rgb, s2)} 100%)`,
    ink: isLight ? "text-neutral-900" : "text-white",
    inkSoft: isLight ? "text-neutral-900/90" : "text-white/90",
    inkFaint: isLight ? "text-neutral-900/80" : "text-white/80",
    control: isLight
      ? "bg-black/5 hover:bg-black/10 text-neutral-900"
      : "bg-white/10 hover:bg-white/20 text-white",
    band,
    contrast,
  };
}
