import { useState } from "react";

import { type AmountEdits, type AmountRow, changedAmounts, seedAmountEdits } from "./amount-edits";

/**
 * The "Edit amounts" mode of a list of rows: what the user typed for each,
 * which rows changed, and the controls. `start` seeds every row with its
 * stored amount; `stop` (cancel, or after a save) clears the edits and leaves
 * the mode.
 */
export function useAmountEdits(rows: AmountRow[]) {
  const [editing, setEditing] = useState(false);
  const [edits, setEdits] = useState<AmountEdits>({});

  function start() {
    setEdits(seedAmountEdits(rows));
    setEditing(true);
  }

  function stop() {
    setEdits({});
    setEditing(false);
  }

  function setEdit(id: string, value: string) {
    setEdits((prev) => ({ ...prev, [id]: value }));
  }

  /** What the row's input shows: the typed text, else the stored amount. */
  function valueOf(row: AmountRow): string {
    return edits[row.id] ?? String(row.amount);
  }

  const changed = editing ? changedAmounts(rows, edits) : [];

  return { editing, changed, start, stop, setEdit, valueOf };
}
