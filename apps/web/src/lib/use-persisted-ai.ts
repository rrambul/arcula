"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { AI_CACHE_PREFIX } from "@/lib/clear-user-data";
import { ApiError } from "@/lib/api-error";
import { useCurrentUserId } from "@/lib/use-current-user-id";
import { useUiStore } from "@/lib/stores/ui-store";

function readLS(key: string | undefined): unknown {
  if (typeof window === "undefined" || !key) return undefined;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : undefined;
  } catch {
    return undefined;
  }
}

function writeLS(key: string | undefined, value: unknown): void {
  if (typeof window === "undefined" || !key) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore quota / serialization errors */
  }
}

export interface PersistedAi<T> {
  data: T | undefined;
  isFetching: boolean;
  isError: boolean;
  /**
   * The failure was the server saying AI is off or unavailable (503): retrying
   * now cannot work, so the card says so instead of offering a retry.
   */
  isUnavailable: boolean;
  hasResult: boolean;
  /** Fetch (or re-fetch) and persist the result for this month + locale. */
  generate: () => void;
}

/**
 * On-demand AI result that survives reloads and navigation. The last result is
 * persisted in localStorage per user+feature+month+locale and shown
 * automatically on return — it never auto-regenerates (no token spend on load /
 * month switch); the user calls `generate()` to (re)compute.
 *
 * Entries are scoped by user id so two accounts on the same browser never see
 * each other's results, and nothing is read or written until the session is
 * known. Sign-out wipes every entry (see `clearLocalUserData`).
 */
export function usePersistedAi<T>(
  feature: string,
  month: string,
  queryFn: (locale: string) => Promise<T>,
): PersistedAi<T> {
  const locale = useLocale();
  const userId = useCurrentUserId();
  const key = userId ? `${AI_CACHE_PREFIX}${userId}:${feature}:${month}:${locale}` : undefined;

  const query = useQuery<T>({
    // userId is part of the key so the cached entry is re-read once the session resolves.
    queryKey: persistedAiKey(feature, month, locale, userId),
    queryFn: () => queryFn(locale),
    enabled: false, // generated on demand, never automatically
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    // Whatever this hook wrote for the key: a result of the same feature.
    initialData: () => readLS(key) as T | undefined,
    initialDataUpdatedAt: () => (readLS(key) !== undefined ? Date.now() : undefined),
  });

  useEffect(() => {
    if (query.data !== undefined) writeLS(key, query.data);
  }, [key, query.data]);

  // Let the AI Review page's header button (re)generate every on-demand AI
  // card at once. Refs keep the listener stable across renders.
  const refetchRef = useRef(query.refetch);
  refetchRef.current = query.refetch;
  const hasDataRef = useRef(query.data !== undefined);
  hasDataRef.current = query.data !== undefined;
  // Subscribing (rather than reading the counter) means a card that mounts later
  // never fires for a request made before it existed. "missing" skips a card
  // that already has a result: regenerating it would spend tokens and replace
  // what the user read.
  useEffect(
    () =>
      useUiStore.subscribe((state, prev) => {
        const request = state.reviewRequest;
        if (request === prev.reviewRequest) return;
        if (request.mode === "missing" && hasDataRef.current) return;
        void refetchRef.current();
      }),
    [],
  );

  return {
    data: query.data,
    isFetching: query.isFetching,
    isError: query.isError,
    isUnavailable: query.error instanceof ApiError && query.error.statusCode === 503,
    hasResult: query.data !== undefined,
    generate: () => {
      void query.refetch();
    },
  };
}

function persistedAiKey(
  feature: string,
  month: string,
  locale: string,
  userId: string | undefined,
) {
  return [feature, month, locale, userId] as const;
}

export interface PersistedAiBatch {
  /** How many of the features have a result for the month. */
  ready: number;
  /** How many are generating right now. */
  fetching: number;
  total: number;
}

/**
 * How far a set of on-demand AI features is for a month, read from the query
 * cache the cards fill: how many have a result and how many are generating.
 * Read-only, so a page can drive one button over several cards without
 * mounting another listener per feature. `features` should be a constant.
 */
export function usePersistedAiBatch(features: readonly string[], month: string): PersistedAiBatch {
  const queryClient = useQueryClient();
  const locale = useLocale();
  const userId = useCurrentUserId();

  // A string snapshot, so the store compares by value and renders only on change.
  const snapshot = useCallback(() => {
    let ready = 0;
    let fetching = 0;
    for (const feature of features) {
      const state = queryClient.getQueryState(persistedAiKey(feature, month, locale, userId));
      if (state?.data !== undefined) ready += 1;
      if (state?.fetchStatus === "fetching") fetching += 1;
    }
    return `${ready}:${fetching}`;
  }, [features, month, locale, userId, queryClient]);
  const subscribe = useCallback(
    (onChange: () => void) => queryClient.getQueryCache().subscribe(onChange),
    [queryClient],
  );
  const value = useSyncExternalStore(subscribe, snapshot, () => "0:0");
  const [ready = 0, fetching = 0] = value.split(":").map(Number);
  return { ready, fetching, total: features.length };
}
