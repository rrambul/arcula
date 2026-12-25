import { BenchmarkType } from "@arcula/shared-types";
import { withMinusSign } from "@arcula/shared-utils";

/**
 * Numbers on the investments page in the UI's language: "+12,1%" in Portuguese
 * and "+12.1%" in English. The shared `signedPercent` always prints a dot,
 * so the web formats its own.
 */

/** A ratio as a percent with its sign, "+11,7%" / "−4,6%"; zero has none. */
export function formatSignedPercent(ratio: number, locale: string): string {
  return withMinusSign(
    new Intl.NumberFormat(locale, {
      style: "percent",
      signDisplay: "exceptZero",
      maximumFractionDigits: 1,
    }),
    ratio,
  );
}

/** A ratio as a percent without a sign, "81%" / "0,7%". */
export function formatPercent(ratio: number, locale: string, maximumFractionDigits = 1): string {
  return new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits }).format(ratio);
}

/**
 * A YYYY-MM month as its short name alone, "dez" / "Dec", for the planned
 * tab. Not the chart tick: that adds the year on January, and "Jan 27" in a
 * tab label reads as a day.
 */
export function formatMonthName(month: string, locale: string): string {
  const date = new Date(`${month}-01T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return month;
  return new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" })
    .format(date)
    .replace(".", "");
}

/** A quantity of shares or coins: up to 8 decimals, grouped. */
export function formatQuantity(quantity: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 8 }).format(quantity);
}

/**
 * The benchmark a position declares, as its contract reads: "110% CDI",
 * "IPCA + 5,5%", "Pré 11%", "Ibovespa". The stored value is a plain percent
 * number (110 means 110%).
 */
export function formatBenchmark(
  type: BenchmarkType | null | undefined,
  value: number | null | undefined,
  locale: string,
  labels: { prefixed: string; prefixedShort: string },
): string | null {
  if (!type) return null;
  const pct = value != null ? formatPercent(value / 100, locale, 2) : null;
  switch (type) {
    case BenchmarkType.CDI:
      return pct ? `${pct} CDI` : "CDI";
    case BenchmarkType.IPCA:
      return pct ? `IPCA + ${pct}` : "IPCA";
    case BenchmarkType.PREFIXED:
      return pct ? `${labels.prefixedShort} ${pct}` : labels.prefixed;
    case BenchmarkType.IBOV:
      return "Ibovespa";
    default:
      return null;
  }
}
