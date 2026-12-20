import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Small AsyncStorage-backed preference hooks for first-run hints, seen-state,
 * and dismissed notifications. Each hook owns one storage key, reads it once on
 * mount, and writes through on change. Under tests AsyncStorage returns null, so
 * every hook resolves to its documented default.
 */

const NUDGES_KEY = "arcula.guideNudgesEnabled";
const SEEN_GUIDES_KEY = "arcula.seenGuides";
const SEEN_CHANGELOG_KEY = "arcula.seenChangelogVersion";
const DISMISSED_REMINDERS_KEY = "arcula.dismissedReminders";

/** Whether first-run "?" hints are shown. Opt-out, default enabled. */
export function useGuideNudgesEnabled() {
  const [enabled, setEnabledState] = useState(true);

  useEffect(() => {
    void AsyncStorage.getItem(NUDGES_KEY).then((v) => {
      if (v === "false") setEnabledState(false);
    });
  }, []);

  const setEnabled = useCallback((next: boolean) => {
    setEnabledState(next);
    void AsyncStorage.setItem(NUDGES_KEY, next ? "true" : "false");
  }, []);

  return { enabled, setEnabled };
}

/** Tracks which feature guides the user has opened. */
export function useSeenGuides() {
  const [seen, setSeen] = useState<Set<string>>(new Set());

  useEffect(() => {
    void AsyncStorage.getItem(SEEN_GUIDES_KEY).then((raw) => {
      if (!raw) return;
      try {
        const arr = JSON.parse(raw) as string[];
        if (Array.isArray(arr)) setSeen(new Set(arr));
      } catch {
        /* ignore malformed cache */
      }
    });
  }, []);

  const markSeen = useCallback((key: string) => {
    setSeen((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      void AsyncStorage.setItem(SEEN_GUIDES_KEY, JSON.stringify([...next]));
      return next;
    });
  }, []);

  const hasSeen = useCallback((key: string) => seen.has(key), [seen]);

  return { seen, hasSeen, markSeen };
}

/** Whether there's a changelog newer than the last version the user opened. */
export function useSeenChangelog(currentVersion: string | undefined) {
  const [lastSeen, setLastSeen] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    void AsyncStorage.getItem(SEEN_CHANGELOG_KEY).then((v) => {
      setLastSeen(v);
      setLoaded(true);
    });
  }, []);

  const markSeen = useCallback(() => {
    if (!currentVersion) return;
    setLastSeen(currentVersion);
    void AsyncStorage.setItem(SEEN_CHANGELOG_KEY, currentVersion);
  }, [currentVersion]);

  const hasUnseen = loaded && !!currentVersion && lastSeen !== currentVersion;

  return { hasUnseen, markSeen, lastSeen };
}

/** Dismissed notification ids, so an alert reappears only when its data changes. */
export function useDismissedReminders() {
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  useEffect(() => {
    void AsyncStorage.getItem(DISMISSED_REMINDERS_KEY).then((raw) => {
      if (!raw) return;
      try {
        const arr = JSON.parse(raw) as string[];
        if (Array.isArray(arr)) setDismissed(new Set(arr));
      } catch {
        /* ignore malformed cache */
      }
    });
  }, []);

  const persist = useCallback((next: Set<string>) => {
    void AsyncStorage.setItem(DISMISSED_REMINDERS_KEY, JSON.stringify([...next]));
  }, []);

  const dismiss = useCallback(
    (id: string) => {
      setDismissed((prev) => {
        const next = new Set(prev);
        next.add(id);
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const dismissAll = useCallback(
    (ids: string[]) => {
      setDismissed((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.add(id));
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const isDismissed = useCallback((id: string) => dismissed.has(id), [dismissed]);

  return { dismissed, isDismissed, dismiss, dismissAll };
}
