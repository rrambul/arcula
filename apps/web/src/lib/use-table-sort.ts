"use client";

import { useState } from "react";
import type { SortDirection } from "@/components/ui/sortable-table-header";

/**
 * The sort state of a table with clickable column headers.
 *
 * Clicking the active column flips its direction; clicking another column
 * starts it ascending, or descending when it is one of `descFirstKeys` (the
 * columns that read best highest-first, like amounts).
 */
export function useTableSort<K extends string>(
  defaultKey: K,
  defaultDir: SortDirection,
  descFirstKeys: readonly K[],
): { sortKey: K; sortDir: SortDirection; toggle: (key: K) => void } {
  const [sortKey, setSortKey] = useState<K>(defaultKey);
  const [sortDir, setSortDir] = useState<SortDirection>(defaultDir);

  function toggle(key: K) {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir(descFirstKeys.includes(key) ? "desc" : "asc");
  }

  return { sortKey, sortDir, toggle };
}
