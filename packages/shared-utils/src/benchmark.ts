/**
 * Benchmark-comparison math for investment returns.
 *
 * Returns are decimals (0.12 = 12%). Periodic rates from the BCB SGS API arrive
 * as percentages — CDI daily (% a.d., series 12) and IPCA monthly (% a.m., series
 * 433) — so they're compounded into a holding-period return, then annualized
 * (actual/365) to compare against the money-weighted portfolio return (XIRR).
 */

/**
 * Compound a list of periodic rates (in %) into a single period return (decimal).
 * e.g. daily CDI `[0.05, 0.05]` (% a.d.) → `1.0005 * 1.0005 − 1`. Empty → 0.
 */
export function accumulateReturn(ratesPercent: number[]): number {
  const factor = ratesPercent.reduce((acc, r) => acc * (1 + r / 100), 1);
  return factor - 1;
}

/**
 * Annualize a holding-period return given the period length in days (actual/365).
 * `(1 + periodReturn)^(365/days) − 1`. Non-positive `days` → 0.
 */
export function annualizeReturn(periodReturn: number, days: number): number {
  if (days <= 0) return 0;
  return Math.pow(1 + periodReturn, 365 / days) - 1;
}

/**
 * Real (inflation-adjusted) return: `(1 + nominal) / (1 + inflation) − 1`.
 * Guards against `inflation <= −100%` (returns the nominal return unchanged).
 */
export function realReturn(nominal: number, inflation: number): number {
  if (1 + inflation <= 0) return nominal;
  return (1 + nominal) / (1 + inflation) - 1;
}

/**
 * Portfolio return as a fraction of a benchmark return (1.1 = 110% do CDI).
 * Returns `null` when the benchmark return is zero or negative — the ratio would
 * be undefined or misleading.
 */
export function percentOfBenchmark(
  portfolioReturn: number,
  benchmarkReturn: number,
): number | null {
  if (benchmarkReturn <= 0) return null;
  return portfolioReturn / benchmarkReturn;
}
