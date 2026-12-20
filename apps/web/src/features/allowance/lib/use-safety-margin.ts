"use client";

import { createPersistedValue, usePersistedValue } from "@/lib/stores/persisted-store";

export const SAFETY_MARGINS = [0, 5, 10, 15] as const;

export type SafetyMargin = (typeof SAFETY_MARGINS)[number];

/**
 * No buffer by default — the allowance is honest arithmetic until the user
 * decides they want a cushion on top of it.
 */
export const DEFAULT_SAFETY_MARGIN: SafetyMargin = 0;

function isSafetyMargin(value: number): value is SafetyMargin {
  return (SAFETY_MARGINS as readonly number[]).includes(value);
}

const safetyMarginStore = createPersistedValue<SafetyMargin>({
  key: "arcula:allowance:margin",
  initial: DEFAULT_SAFETY_MARGIN,
  parse: (raw) => {
    const stored = Number(raw);
    return isSafetyMargin(stored) ? stored : undefined;
  },
  serialize: String,
});

/**
 * The share of income held back from the month's allowance, remembered per
 * browser. Aiming to leave a little more than the aporte requires is what keeps
 * one unforeseen R$800 from taking the goal down with it.
 *
 * Starts on the default so the server render and the first client render agree,
 * then restores the stored choice after mount.
 */
export function useSafetyMargin(): [SafetyMargin, (pct: SafetyMargin) => void] {
  return usePersistedValue(safetyMarginStore);
}

/** False until the stored margin has been read, after the first mount. */
export function useSafetyMarginLoaded(): boolean {
  return safetyMarginStore((s) => s.hydrated);
}
