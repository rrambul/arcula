const DEFAULT_LOCALE = "pt-BR";
const DEFAULT_CURRENCY = "BRL";

/**
 * Runtime-configurable formatting defaults. Apps can call
 * `setCurrencyConfig` once (e.g. after loading the user's profile) so that
 * every `formatCurrency`/date call without explicit args uses the user's
 * preferred currency and locale — no need to thread args through every call.
 */
let configuredCurrency = DEFAULT_CURRENCY;
let configuredLocale = DEFAULT_LOCALE;

export function setCurrencyConfig(config: { currency?: string; locale?: string }): void {
  if (config.currency) configuredCurrency = config.currency;
  if (config.locale) configuredLocale = config.locale;
}

/** Map a currency code to a sensible locale for number formatting. */
export function localeForCurrency(currency: string): string {
  switch (currency) {
    case "USD":
      return "en-US";
    case "EUR":
      return "de-DE";
    case "GBP":
      return "en-GB";
    case "BRL":
    default:
      return "pt-BR";
  }
}

/** The typographic minus (U+2212): as wide as "+", so signed columns line up. */
export const MINUS_SIGN = "\u2212";

/** Formats with `format`, writing a negative's sign as U+2212 instead of Intl's hyphen-minus. */
export function withMinusSign(format: Intl.NumberFormat, amount: number): string {
  return format
    .formatToParts(amount)
    .map((part) => (part.type === "minusSign" ? MINUS_SIGN : part.value))
    .join("");
}

/**
 * Formats a number as currency, for display: a negative amount reads
 * "−R$ 10,00" with the typographic minus (U+2212), in every locale, where Intl
 * gives a hyphen-minus. Machine-readable outputs (CSV, the PDF's standard
 * fonts) must not use it as is. When `currency`/`locale` are omitted, the
 * runtime-configured values (see `setCurrencyConfig`) are used.
 */
export function formatCurrency(
  amount: number,
  currency = configuredCurrency,
  locale = configuredLocale,
): string {
  return withMinusSign(new Intl.NumberFormat(locale, { style: "currency", currency }), amount);
}

/**
 * A chart axis figure: compact currency in the UI locale, at most one decimal,
 * so even steps stay apart ("R$10K", "R$2.5K" in English; "R$ 10 mil",
 * "R$ 2,5 mil" in Portuguese). Negatives take U+2212, like `formatCurrency`.
 */
export function formatCompactCurrency(
  amount: number,
  currency = configuredCurrency,
  locale = configuredLocale,
): string {
  return withMinusSign(
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      notation: "compact",
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    }),
    amount,
  );
}

/**
 * Formats a date for display.
 */
export function formatDate(date: Date, locale = configuredLocale): string {
  // Transaction dates are calendar dates stored as UTC midnight (@db.Date), so
  // format in UTC — otherwise a negative-offset timezone (e.g. Brazil, UTC−3)
  // renders the previous day.
  return new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

/**
 * Formats a month string (YYYY-MM) for display (e.g., "March 2026").
 */
export function formatMonthDisplay(monthStr: string, locale = configuredLocale): string {
  // A missing part is NaN, which gives an Invalid Date, as `new Date(undefined)` did.
  const [year = NaN, month = NaN] = monthStr.split("-").map(Number);
  const date = new Date(year, month - 1, 1);
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
  }).format(date);
}

/** Rounds money to cents. */
export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Rounds a rate to four decimals (0.1234 = 12.34%). */
export function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

/** "+12.3%" / "−12.3%" — signed percentage from a decimal, to one place, with U+2212. */
export function signedPercent(percent: number): string {
  return `${percent >= 0 ? "+" : MINUS_SIGN}${Math.abs(percent * 100).toFixed(1)}%`;
}
