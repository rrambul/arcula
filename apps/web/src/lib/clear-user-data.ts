import type { QueryClient } from "@tanstack/react-query";
import { clearDataCache } from "@/lib/pwa/data-cache";

/**
 * Prefix of the persisted on-demand AI results from `use-persisted-ai.ts`.
 */
export const AI_CACHE_PREFIX = "arcula:ai:";

/**
 * Prefix of a per-browser setting that holds a figure of the user's money
 * (the projection's starting amount). Kept like a preference, but wiped on
 * sign-out with the AI results: it is the user's data, not a UI choice.
 */
export const USER_DATA_PREFIX = "arcula:user:";

/**
 * Every localStorage entry under these prefixes holds a user's data.
 * Everything else under `arcula:` is a UI preference (view mode, dismissed
 * nudges, seen guides…) and deliberately survives a sign-out.
 */
const USER_DATA_PREFIXES = [AI_CACHE_PREFIX, USER_DATA_PREFIX];

/**
 * Drop everything cached for the signed-in user: the in-memory React Query
 * cache, the persisted AI results and the stored money figures. Called on
 * sign-out (and whenever the session ends, so an expired session or a
 * sign-out from another tab clears too) so the next person on this browser
 * never sees the last user's numbers.
 */
export function clearLocalUserData(queryClient: QueryClient): void {
  queryClient.clear();
  void clearDataCache();
  removeStoredUserData();
}

function removeStoredUserData(): void {
  if (typeof window === "undefined") return;
  try {
    const storage = window.localStorage;
    const doomed: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && USER_DATA_PREFIXES.some((prefix) => key.startsWith(prefix))) doomed.push(key);
    }
    for (const key of doomed) storage.removeItem(key);
  } catch {
    /* storage unavailable (private mode, blocked) — nothing to clear */
  }
}
