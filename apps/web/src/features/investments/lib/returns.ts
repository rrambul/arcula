import { formatCurrency, round2 } from "@arcula/shared-utils";
import type { Investment } from "@arcula/shared-types";

/** "+R$1.000,00" / "-R$1.000,00" — signed currency. */
export function signedCurrency(amount: number): string {
  return `${amount >= 0 ? "+" : ""}${formatCurrency(amount)}`;
}

/**
 * Tailwind text colour for a gain (emerald) or loss (red). The 700 shades: the
 * 600s read at about 3.5:1 on a light card, under the 4.5:1 small text needs.
 */
export function returnColor(amount: number): string {
  return amount >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400";
}

/** ▲ / ▼ / "" — a non-colour signal of gain/loss for accessibility. */
export function returnGlyph(amount: number): string {
  if (amount > 0) return "▲";
  if (amount < 0) return "▼";
  return "";
}

export interface PortfolioReturn {
  costBasis: number;
  currentValue: number;
  returnAmount: number;
  returnPercent: number;
  /** True when at least one active position is marked-to-market. */
  hasMarked: boolean;
}

/**
 * Single source of truth for the active portfolio's cost basis, current value
 * and return — used by both the summary card and the returns table so the two
 * can't drift. Active (non-planned) positions only; unmarked positions count at
 * cost (flat), and `hasMarked` flags whether there's any real return to show.
 */
export function computePortfolioReturn(investments: Investment[]): PortfolioReturn {
  let costBasis = 0;
  let currentValue = 0;
  let hasMarked = false;
  for (const inv of investments) {
    if (inv.isPlanned) continue;
    const invested = inv.totalAmount ?? inv.amount;
    costBasis += invested;
    if (inv.currentValue != null) {
      currentValue += inv.currentValue;
      hasMarked = true;
    } else {
      currentValue += invested;
    }
  }
  const returnAmount = round2(currentValue - costBasis);
  return {
    costBasis: round2(costBasis),
    currentValue: round2(currentValue),
    returnAmount,
    returnPercent: costBasis > 0 ? returnAmount / costBasis : 0,
    hasMarked,
  };
}
