/**
 * Reads `MARKET_RATES`: "on" (the default, also when unset or empty) lets the API
 * ask the Banco Central do Brasil for today's CDI rate and the CDI/IPCA history;
 * "off" makes it ask nothing, so no request leaves the server and the built-in
 * CDI rate stands in. Any other value stops the API at boot: a typo such as
 * "of" must not quietly leave the lookups on for an admin who wanted them off.
 */
export function parseMarketRates(raw: string | undefined): boolean {
  const value = raw?.trim().toLowerCase() ?? "";
  if (value === "" || value === "on") return true;
  if (value === "off") return false;
  throw new Error(`MARKET_RATES must be "on" or "off" (got "${raw}")`);
}
