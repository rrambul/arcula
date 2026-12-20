"use client";

import { createPersistedIdSet, usePersistedIdSet } from "../lib/use-persisted-id-set";

const seenToursStore = createPersistedIdSet("arcula:guides:tours-seen");

export interface SeenTours {
  /** True when this tour has already been started/seen. */
  hasSeenTour: (id: string) => boolean;
  /** Record a tour as seen, syncing every hook instance and tab. */
  markTourSeen: (id: string) => void;
  /**
   * False until the persisted set has been read from localStorage after mount.
   * Consumers that decide whether to auto-fire something must wait for this —
   * before hydration `hasSeenTour` always returns false (empty initial state).
   */
  hydrated: boolean;
}

/**
 * Tracks which coachmark tours the user has started, so auto-start fires only
 * once per browser. Mirrors `useSeenGuides`: per-browser localStorage, shared by
 * every component in the tab through one store and across tabs via the native
 * `storage` event. Starts empty so the server render and first
 * client render agree, then resolves after mount.
 */
export function useSeenTours(): SeenTours {
  const { has, add, hydrated } = usePersistedIdSet(seenToursStore);
  return { hasSeenTour: has, markTourSeen: add, hydrated };
}
