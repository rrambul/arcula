"use client";

import { createPersistedValue, usePersistedValue } from "@/lib/stores/persisted-store";

const boughtLastStore = createPersistedValue<boolean>({
  key: "arcula:purchase-lists:bought-last",
  initial: false,
  parse: (raw) => raw === "1",
  serialize: (on) => (on ? "1" : "0"),
});

/**
 * Whether a list shows its bought items after the rest, remembered per browser.
 * Off by default: the list keeps the order its owner gave it. Only the view
 * changes; the items keep their positions.
 */
export function useBoughtLast(): [boolean, (on: boolean) => void] {
  return usePersistedValue(boughtLastStore);
}
