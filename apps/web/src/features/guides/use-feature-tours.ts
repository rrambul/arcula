"use client";

import { createPersistedValue, usePersistedValue } from "@/lib/stores/persisted-store";

/** Tour invitations are opt-out: shown unless the user has turned them off. */
const featureToursStore = createPersistedValue<boolean>({
  key: "arcula:guides:tours",
  initial: true,
  // Unset → default ON. Only the literal "false" disables.
  parse: (raw) => raw !== "false",
  serialize: (value) => (value ? "true" : "false"),
});

export interface FeatureTours {
  /** Whether pages with a coachmark tour offer it with a "Take the tour" button. */
  enabled: boolean;
  /** Toggle the preference, syncing every hook instance and tab. */
  setEnabled: (value: boolean) => void;
}

/**
 * The "Show feature tours" preference, per browser, on by default. Off, no page
 * offers its tour on its own; the guide dialog's "Take the tour" (help button,
 * `?guide=` links, the Learn hub) still starts one. Mirrors
 * `useGuideNudgesEnabled`.
 */
export function useFeatureToursEnabled(): FeatureTours {
  const [enabled, setEnabled] = usePersistedValue(featureToursStore);
  return { enabled, setEnabled };
}
