import type { CdiYieldProjection } from "../api/use-investments";

/**
 * The `rateDate` the API sends when the CDI rate is its built-in one, not a rate
 * the Banco Central published: the admin turned the lookups off
 * (`MARKET_RATES=off`) or no lookup has worked since the server started.
 */
const BUILT_IN_RATE_DATE = "fallback";

/**
 * Where the CDI rate behind a projection came from:
 * - `live`: the rate the Banco Central publishes now;
 * - `builtIn`: the API's built-in rate (lookups off, or none has worked yet);
 * - `stale`: the last rate the API fetched, served again because the Banco
 *   Central could not be reached just now. `publishedOn` is the date the Banco
 *   Central gave it (UTC midnight), or null when that date does not parse.
 */
export type CdiRateStatus =
  | { kind: "live" }
  | { kind: "builtIn" }
  | { kind: "stale"; publishedOn: Date | null; rawDate: string };

export function cdiRateStatus(cdi: Pick<CdiYieldProjection, "rateDate" | "isLive">): CdiRateStatus {
  if (cdi.rateDate === BUILT_IN_RATE_DATE) return { kind: "builtIn" };
  if (!cdi.isLive && cdi.rateDate) {
    return { kind: "stale", publishedOn: parseBcbDate(cdi.rateDate), rawDate: cdi.rateDate };
  }
  return { kind: "live" };
}

/** Reads the Banco Central's "dd/mm/yyyy" as a UTC date; null for anything else. */
export function parseBcbDate(raw: string): Date | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(raw);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date : null;
}
