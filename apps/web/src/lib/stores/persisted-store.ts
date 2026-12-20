"use client";

import { useEffect } from "react";
import { create, type StoreApi, type UseBoundStore } from "zustand";

export interface PersistedValueOptions<T> {
  /**
   * localStorage key. Each store keeps the key and string format of the hook it
   * replaced, so choices saved before the stores existed still load.
   */
  key: string;
  /** Value before hydration, and whenever nothing valid is stored. */
  initial: T;
  /** Turns the stored string back into a value; undefined rejects it (→ `initial`). */
  parse: (raw: string) => T | undefined;
  serialize: (value: T) => string;
}

interface PersistedValueState<T> {
  value: T;
  /** False until localStorage has been read, after the first mount. */
  hydrated: boolean;
  setValue: (value: T) => void;
  /** Loads every persisted store (see `hydrateAll`). */
  hydrate: () => void;
  hydrateSelf: () => void;
}

export type PersistedValueStore<T> = UseBoundStore<StoreApi<PersistedValueState<T>>>;

/**
 * Every persisted store loads from localStorage at the same moment: the first
 * mount that hydrates one hydrates all. So `hydrated` on one store also means
 * the others are loaded, and a component reading two of them (seen tours +
 * tips on/off) never decides on one stored value and one default.
 */
const hydrators = new Set<() => void>();
let appHydrated = false;

function hydrateAll(): void {
  appHydrated = true;
  hydrators.forEach((hydrate) => hydrate());
}

function read<T>({ key, initial, parse }: PersistedValueOptions<T>): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return initial;
    return parse(raw) ?? initial;
  } catch {
    // localStorage unavailable (e.g. private mode) — stay on the default.
    return initial;
  }
}

/**
 * A per-browser preference held in a zustand store and saved to localStorage.
 * Every component reading it shares the one value, so a change in one place
 * shows everywhere in the same tab; other tabs follow through the native
 * `storage` event.
 *
 * Starts on `initial` so the server render and the first client render agree;
 * `usePersistedValue` reads the stored value after mount.
 */
export function createPersistedValue<T>(options: PersistedValueOptions<T>): PersistedValueStore<T> {
  let listening = false;
  const store = create<PersistedValueState<T>>()((set, get) => ({
    value: options.initial,
    hydrated: false,
    setValue: (value) => {
      set({ value });
      try {
        window.localStorage.setItem(options.key, options.serialize(value));
      } catch {
        // localStorage unavailable — the choice just won't survive a reload.
      }
    },
    hydrate: () => {
      if (!get().hydrated) hydrateAll();
    },
    hydrateSelf: () => {
      if (get().hydrated) return;
      set({ value: read(options), hydrated: true });
      if (listening) return;
      listening = true;
      window.addEventListener("storage", (event) => {
        // key is null when another tab cleared the whole storage.
        if (event.key === options.key || event.key === null) set({ value: read(options) });
      });
    },
  }));
  hydrators.add(() => store.getState().hydrateSelf());
  // A store first loaded after the app has hydrated (a lazily loaded page) can
  // read storage right away: the server-render agreement only matters before.
  if (appHydrated) store.getState().hydrateSelf();
  return store;
}

/** Reads a persisted store as `[value, setValue]`, loading the stored value after mount. */
export function usePersistedValue<T>(store: PersistedValueStore<T>): [T, (value: T) => void] {
  const value = store((s) => s.value);
  const setValue = store((s) => s.setValue);
  useEffect(() => {
    store.getState().hydrate();
  }, [store]);
  return [value, setValue];
}
