"use client";

import { USER_DATA_PREFIX } from "@/lib/clear-user-data";
import { createPersistedValue, usePersistedValue } from "@/lib/stores/persisted-store";

export const PROJECTION_HORIZONS = [6, 12, 18, 24] as const;

export type ProjectionHorizon = (typeof PROJECTION_HORIZONS)[number];

/** A share of each month's income held back for the unforeseen, until the user picks another. */
export const DEFAULT_CONTINGENCY_PCT = 4;

function isHorizon(value: number): value is ProjectionHorizon {
  return (PROJECTION_HORIZONS as readonly number[]).includes(value);
}

/** A stored number, or undefined when it is not one in `min..max`. */
function numberIn(raw: string, min: number, max: number): number | undefined {
  const value = Number(raw);
  return Number.isFinite(value) && value >= min && value <= max ? value : undefined;
}

const horizonStore = createPersistedValue<ProjectionHorizon>({
  key: "arcula:projection:horizon",
  initial: 12,
  parse: (raw) => {
    const value = Number(raw);
    return isHorizon(value) ? value : undefined;
  },
  serialize: String,
});

const contingencyStore = createPersistedValue<number>({
  key: "arcula:projection:contingency",
  initial: DEFAULT_CONTINGENCY_PCT,
  parse: (raw) => numberIn(raw, 0, 100),
  serialize: String,
});

// The starting amount is the user's savings, not a UI choice: under the
// user-data prefix, so sign-out wipes it for the next person on this browser.
const initialAmountStore = createPersistedValue<number>({
  key: `${USER_DATA_PREFIX}projection:initial-amount`,
  initial: 0,
  parse: (raw) => numberIn(raw, 0, Number.MAX_SAFE_INTEGER),
  serialize: String,
});

/**
 * The projection's three settings, remembered per browser: the horizon, the
 * contingency margin (% of income) and the starting amount. A planning page
 * that forgets them on every visit makes the user type their savings again.
 */
export function useProjectionHorizon() {
  return usePersistedValue(horizonStore);
}

export function useProjectionContingency() {
  return usePersistedValue(contingencyStore);
}

export function useProjectionInitialAmount() {
  return usePersistedValue(initialAmountStore);
}
