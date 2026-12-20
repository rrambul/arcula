"use client";

import { createPersistedValue, usePersistedValue } from "@/lib/stores/persisted-store";

/** Nudges are opt-out: enabled unless the user has explicitly turned them off. */
const guideNudgesStore = createPersistedValue<boolean>({
  key: "arcula:guides:nudges",
  initial: true,
  // Unset → default ON. Only the literal "false" disables.
  parse: (raw) => raw !== "false",
  serialize: (value) => (value ? "true" : "false"),
});

export interface GuideNudges {
  /** Whether first-run "?" nudges should be shown. Defaults to true. */
  enabled: boolean;
  /** Toggle the preference, syncing every hook instance and tab. */
  setEnabled: (value: boolean) => void;
}

/**
 * User preference for the Phase 3 first-run "?" nudges. Persisted per-browser
 * (localStorage), defaulting to ON when unset. Shared by every component in the
 * tab through one store and across tabs via the native `storage` event. Starts
 * at the default so the server render and first client render agree, then
 * resolves after mount. Mirrors `useSeenGuides`.
 */
export function useGuideNudgesEnabled(): GuideNudges {
  const [enabled, setEnabled] = usePersistedValue(guideNudgesStore);
  return { enabled, setEnabled };
}
