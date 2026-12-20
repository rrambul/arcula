/**
 * CDI (Certificado de Depósito Interbancário) yield calculations.
 *
 * The CDI rate closely tracks the SELIC target rate set by Brazil's Central Bank.
 * 100% CDI means the investment yields the full CDI rate.
 *
 * Current annual CDI rate: ~14.25% (as of 2025/2026).
 * This should be updated periodically to reflect the current SELIC target.
 */

/** Annual CDI rate as a decimal (14.25% = 0.1425) */
export const CDI_ANNUAL_RATE = 0.1425;

/**
 * Calculates the monthly equivalent rate from an annual rate using compound interest.
 * Formula: (1 + annual)^(1/12) - 1
 */
export function getMonthlyRate(annualRate: number = CDI_ANNUAL_RATE): number {
  return Math.pow(1 + annualRate, 1 / 12) - 1;
}

/**
 * Calculates the projected yield for an investment amount at 100% CDI
 * over a given number of months using compound interest.
 *
 * @param principal - The investment amount
 * @param months - Number of months to project (default 12)
 * @param cdiPercentage - Percentage of CDI (default 1.0 = 100%)
 * @param annualRate - Annual CDI rate (default CDI_ANNUAL_RATE)
 * @returns Object with projected total, yield amount, and effective rate
 */
export function calculateCdiYield(
  principal: number,
  months: number = 12,
  cdiPercentage: number = 1.0,
  annualRate: number = CDI_ANNUAL_RATE,
): { total: number; yield: number; effectiveRate: number } {
  const monthlyRate = getMonthlyRate(annualRate) * cdiPercentage;
  const total = principal * Math.pow(1 + monthlyRate, months);
  const yieldAmount = total - principal;
  const effectiveRate = principal > 0 ? yieldAmount / principal : 0;

  return {
    total: Math.round(total * 100) / 100,
    yield: Math.round(yieldAmount * 100) / 100,
    effectiveRate: Math.round(effectiveRate * 10000) / 10000, // 4 decimal places
  };
}
