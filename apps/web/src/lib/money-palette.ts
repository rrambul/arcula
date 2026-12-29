"use client";

import { createPersistedValue, usePersistedValue } from "@/lib/stores/persisted-store";

/**
 * The colour sets for money a user can pick in Settings. Each one only recolours
 * income, expenses and investments: `CHART_SERIES` (components/charts/chart-utils.ts)
 * has the values and says what each set is for.
 */
export const MONEY_PALETTES = ["arcula", "vivid", "distinct"] as const;

export type MoneyPalette = (typeof MONEY_PALETTES)[number];

export const DEFAULT_MONEY_PALETTE: MoneyPalette = "arcula";

const moneyPaletteStore = createPersistedValue<MoneyPalette>({
  key: "arcula:appearance:palette",
  initial: DEFAULT_MONEY_PALETTE,
  parse: (raw) => MONEY_PALETTES.find((palette) => palette === raw),
  serialize: String,
});

/** The chosen colour set, remembered per browser like the light or dark theme. */
export function useMoneyPalette(): [MoneyPalette, (palette: MoneyPalette) => void] {
  return usePersistedValue(moneyPaletteStore);
}
