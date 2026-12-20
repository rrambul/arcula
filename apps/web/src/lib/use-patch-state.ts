"use client";

import { useCallback, useState } from "react";

/**
 * One object of related, independent fields (a list page's tab, sort, view and
 * filters) instead of a `useState` per field. `patch` merges a partial update,
 * or the result of a function of the current state (for a toggle that must
 * read the latest value); `reset` goes back to `initial`. For fields with rules between them (changing
 * one resets another), use `useReducer` with the reducer in the feature's `lib/`.
 */
export function usePatchState<T extends object>(
  initial: T,
): [T, (patch: Partial<T> | ((prev: T) => Partial<T>)) => void, () => void] {
  // `initial` is read once, like useState's.
  const [first] = useState(initial);
  const [state, setState] = useState(first);
  const patch = useCallback(
    (p: Partial<T> | ((prev: T) => Partial<T>)) =>
      setState((prev) => ({ ...prev, ...(typeof p === "function" ? p(prev) : p) })),
    [],
  );
  const reset = useCallback(() => setState(first), [first]);
  return [state, patch, reset];
}
