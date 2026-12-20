"use client";

import { useCallback } from "react";
import {
  createPersistedValue,
  usePersistedValue,
  type PersistedValueStore,
} from "@/lib/stores/persisted-store";

export type PersistedIdSetStore = PersistedValueStore<ReadonlySet<string>>;

/**
 * A set of string ids persisted per browser in localStorage under `storageKey`
 * as a JSON array. Bad JSON, a non-array or non-string entries read as nothing
 * seen.
 */
export function createPersistedIdSet(storageKey: string): PersistedIdSetStore {
  return createPersistedValue<ReadonlySet<string>>({
    key: storageKey,
    initial: new Set(),
    parse: (raw) => {
      try {
        const parsed: unknown = JSON.parse(raw);
        return Array.isArray(parsed)
          ? new Set(parsed.filter((k): k is string => typeof k === "string"))
          : undefined;
      } catch {
        return undefined;
      }
    },
    serialize: (ids) => JSON.stringify([...ids]),
  });
}

export interface PersistedIdSet {
  /** True when this id is in the set. */
  has: (id: string) => boolean;
  /** Add an id, syncing every hook instance and tab. */
  add: (id: string) => void;
  /**
   * False until the persisted set has been read from localStorage after mount.
   * Before hydration `has` always returns false (empty initial state).
   */
  hydrated: boolean;
}

/**
 * Reads a persisted id set (see `createPersistedIdSet`). Every component using
 * the same store shares one set, and other tabs follow through the native
 * `storage` event. Starts empty so the server render and first client render
 * agree, then resolves after mount.
 */
export function usePersistedIdSet(store: PersistedIdSetStore): PersistedIdSet {
  const [ids, setIds] = usePersistedValue(store);
  const hydrated = store((s) => s.hydrated);

  const has = useCallback((id: string) => ids.has(id), [ids]);

  const add = useCallback(
    (id: string) => {
      // Read storage first if nothing has yet, so an early add can't drop stored ids.
      store.getState().hydrate();
      const current = store.getState().value;
      if (current.has(id)) return;
      setIds(new Set(current).add(id));
    },
    [store, setIds],
  );

  return { has, add, hydrated };
}
