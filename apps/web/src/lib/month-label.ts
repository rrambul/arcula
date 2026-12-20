/**
 * A `YYYY-MM` month as words in the UI's language, read in UTC so the month
 * never shifts a day back in Brazil's timezone. Only the first letter is
 * uppercased: CSS `capitalize` uppercases every word ("Dezembro De 2026"),
 * which is wrong in Portuguese.
 */
export function formatMonthLabel(
  month: string,
  locale: string,
  style: "long" | "short" = "long",
): string {
  const date = new Date(`${month}-01T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return month;
  const label = new Intl.DateTimeFormat(locale, {
    month: style,
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * A `YYYY-MM` month inside a sentence ("Só em dezembro de 2026"): as
 * `formatMonthLabel`, without the capital, which Portuguese month names only
 * take at the start of a sentence. `withYear: false` where the month on
 * screen already says which year ("Personalizada em dezembro").
 */
export function formatMonthInline(month: string, locale: string, withYear = true): string {
  const date = new Date(`${month}-01T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return month;
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    ...(withYear && { year: "numeric" }),
    timeZone: "UTC",
  }).format(date);
}

/**
 * A chart tick for a month: the short month name, plus a two-digit year on
 * January or when `withYear` is set (the first tick), so a run of months that
 * crosses a year still reads ("dez", "jan 27", "fev").
 */
export function formatMonthTick(month: string, locale: string, withYear = false): string {
  const date = new Date(`${month}-01T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return month;
  const name = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" })
    .format(date)
    .replace(".", "");
  if (!withYear && date.getUTCMonth() !== 0) return name;
  return `${name} ${String(date.getUTCFullYear()).slice(2)}`;
}

/**
 * A date-only value (stored at UTC midnight) as day and short month, for rows
 * that sit under a month already on screen: "05 dez" in Portuguese, "Dec 05"
 * in English. Read in UTC so the 1st never shows as the last day of the month
 * before in Brazil's timezone; the " de " and the abbreviation's dot that
 * pt-BR adds are dropped.
 */
export function formatDayMonth(date: Date | string, locale: string): string {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return "";
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", timeZone: "UTC" })
    .formatToParts(value)
    .filter((part) => part.type === "day" || part.type === "month")
    .map((part) => part.value.replace(".", ""))
    .join(" ");
}
