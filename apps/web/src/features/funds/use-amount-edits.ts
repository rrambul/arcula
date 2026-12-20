"use client";

import { useCallback, useState } from "react";
import { useLocale } from "next-intl";
import type { Fund } from "@arcula/shared-types";
import { seedAmountEdits } from "./lib/funds";

export interface AmountEdits {
  /** The draft amounts for `fundId` while it is being edited, else null. */
  editsFor: (fundId: string) => Record<string, string> | null;
  /** The draft amounts of the goal being edited ({} when none is). */
  edits: Record<string, string>;
  start: (fund: Fund) => void;
  change: (contributionId: string, value: string) => void;
  cancel: () => void;
}

/**
 * Inline editing of a goal's contribution amounts: which goal is being edited
 * and its draft amounts, as one value, so drafts never outlive the goal they
 * belong to. One goal at a time.
 */
export function useAmountEdits(): AmountEdits {
  const locale = useLocale();
  const [editing, setEditing] = useState<{ fundId: string; edits: Record<string, string> } | null>(
    null,
  );

  const start = useCallback(
    (fund: Fund) =>
      setEditing({ fundId: fund.id, edits: seedAmountEdits(fund.contributions ?? [], locale) }),
    [locale],
  );
  const change = useCallback(
    (contributionId: string, value: string) =>
      setEditing((prev) => prev && { ...prev, edits: { ...prev.edits, [contributionId]: value } }),
    [],
  );
  const cancel = useCallback(() => setEditing(null), []);

  return {
    editsFor: (fundId) => (editing?.fundId === fundId ? editing.edits : null),
    edits: editing?.edits ?? {},
    start,
    change,
    cancel,
  };
}
