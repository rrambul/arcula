"use client";

import { createPersistedValue, usePersistedValue } from "@/lib/stores/persisted-store";

const breakdownOpenStore = createPersistedValue<boolean>({
  key: "arcula:allowance:breakdown",
  initial: false,
  // Anything but the stored open flag stays collapsed.
  parse: (raw) => raw === "1",
  serialize: (open) => (open ? "1" : "0"),
});

/**
 * Whether the allowance card's line-by-line breakdown is expanded, remembered
 * per browser.
 *
 * Collapsed by default: the headline answers the question, and eight rows of
 * arithmetic at the top of the dashboard buries everything below it. The people
 * who want the "why" open it once and it stays open.
 *
 * Starts closed so the server render and the first client render agree, then
 * restores the stored choice after mount.
 */
export function useBreakdownOpen(): [boolean, (open: boolean) => void] {
  return usePersistedValue(breakdownOpenStore);
}
