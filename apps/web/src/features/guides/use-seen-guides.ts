"use client";

import { createPersistedIdSet, usePersistedIdSet } from "./lib/use-persisted-id-set";

const seenGuidesStore = createPersistedIdSet("arcula:guides:seen");

export interface SeenGuides {
  /** True when this guide has already been opened. */
  hasSeen: (key: string) => boolean;
  /** Record a guide as seen, syncing every hook instance and tab. */
  markSeen: (key: string) => void;
  /** True once the seen-set has resolved from localStorage (post-mount). */
  hydrated: boolean;
}

/**
 * Tracks which feature guides the user has opened, to drive the Phase 3
 * first-run nudge fade. State is per-browser (localStorage), shared by
 * every component in the tab through one store and across tabs via the native
 * `storage` event. Starts empty so the server render and first client
 * render agree, then resolves after mount.
 */
export function useSeenGuides(): SeenGuides {
  const { has, add, hydrated } = usePersistedIdSet(seenGuidesStore);
  return { hasSeen: has, markSeen: add, hydrated };
}
