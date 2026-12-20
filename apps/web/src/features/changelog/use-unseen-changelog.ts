"use client";

import { useCallback } from "react";
import { createPersistedValue, usePersistedValue } from "@/lib/stores/persisted-store";
import { CHANGELOG } from "./changelog-data";

/** Newest changelog version, or undefined when the changelog is empty. */
export const LATEST_CHANGELOG_VERSION = CHANGELOG[0]?.version;

const lastSeenStore = createPersistedValue<string | null>({
  key: "arcula:changelog:last-seen-version",
  // Nothing recorded (or localStorage unavailable) — treat as nothing seen.
  initial: null,
  parse: (raw) => raw || null,
  serialize: (version) => version ?? "",
});

export interface UnseenChangelog {
  /** True when the newest release hasn't been opened yet. */
  hasUnseen: boolean;
  /** Record the newest release as seen, clearing the badge everywhere. */
  markSeen: () => void;
}

/**
 * Tracks whether the newest changelog entry has been opened, to drive the
 * "new updates" badge on the sidebar changelog link. State is per-browser
 * (localStorage), shared by every component in the tab through one store and
 * across tabs via the native `storage` event. Starts `false` so the server
 * render and first client render agree, then resolves after mount.
 */
export function useUnseenChangelog(): UnseenChangelog {
  const [lastSeen, setLastSeen] = usePersistedValue(lastSeenStore);
  const hydrated = lastSeenStore((s) => s.hydrated);
  const hasUnseen = !!LATEST_CHANGELOG_VERSION && hydrated && lastSeen !== LATEST_CHANGELOG_VERSION;

  const markSeen = useCallback(() => {
    if (!LATEST_CHANGELOG_VERSION) return;
    setLastSeen(LATEST_CHANGELOG_VERSION);
  }, [setLastSeen]);

  return { hasUnseen, markSeen };
}
