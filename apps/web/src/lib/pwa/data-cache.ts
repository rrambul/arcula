import { DATA_CACHE } from "./service-worker-source";

/**
 * Empties the service worker's copy of API answers, which holds the signed-in
 * user's numbers. Called on sign-out and before a sign-in, so the next person
 * on this browser never reads the last one's data offline.
 */
export async function clearDataCache(): Promise<void> {
  if (typeof caches === "undefined") return;
  try {
    await caches.delete(DATA_CACHE);
  } catch {
    // Storage blocked (private mode): there is no cache to clear.
  }
}
