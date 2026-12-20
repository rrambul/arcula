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

/**
 * Formats a number as currency. When `currency`/`locale` are omitted, the
 * runtime-configured values (see `setCurrencyConfig`) are used.
 */
export function formatCurrency(
  amount: number,
  currency = configuredCurrency,
  locale = configuredLocale,
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
  }).format(amount);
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

/** "+12.3%" / "-12.3%" — signed percentage from a decimal, to one place. */
export function signedPercent(percent: number): string {
  return `${percent >= 0 ? "+" : ""}${(percent * 100).toFixed(1)}%`;
}
