import type { CdiYieldProjection } from "../api/use-investments";

/**
 * The `rateDate` the API sends when the CDI rate is its built-in one, not a rate
 * the Banco Central published: the admin turned the lookups off
 * (`MARKET_RATES=off`) or the Banco Central could not be reached.
 */
const BUILT_IN_RATE_DATE = "fallback";

/** True when the CDI rate behind a projection is the API's built-in rate. */
export function usesBuiltInCdiRate(cdi: Pick<CdiYieldProjection, "rateDate">): boolean {
  return cdi.rateDate === BUILT_IN_RATE_DATE;
}
