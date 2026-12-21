import { formatCurrency } from "@arcula/shared-utils";

/** The typographic minus (U+2212): as wide as "+", so signed columns line up. */
export const MINUS_SIGN = "\u2212";

/**
 * "+R$ 10,00" / "−R$ 10,00": the sign says which way the money went, so an
 * amount never depends on its colour to be read. Zero reads as "+".
 */
export function signedMoney(amount: number): string {
  // Math.abs also turns -0 into 0, which Intl would print as "-0".
  const figure = formatCurrency(Math.abs(amount));
  return amount < 0 ? `${MINUS_SIGN}${figure}` : `+${figure}`;
}

/**
 * Money going out, in ink: "−R$ 10,00" for a positive amount (expenses are
 * stored positive). Ordinary spending is not a problem, so it takes the sign
 * and no colour; zero has no sign.
 */
export function moneyOut(amount: number): string {
  const figure = formatCurrency(Math.abs(amount));
  return amount === 0 ? figure : `${MINUS_SIGN}${figure}`;
}
