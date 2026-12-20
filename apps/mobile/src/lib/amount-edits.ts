import { parseDecimalInput } from "@/lib/decimal-input";

/** A row whose amount can be edited in place. */
export interface AmountRow {
  id: string;
  amount: number;
}

/** A row's new amount, ready for the batch update. */
export interface AmountChange {
  id: string;
  amount: number;
}

/** The amounts as typed, keyed by row id. A row not edited yet has no entry. */
export type AmountEdits = Partial<Record<string, string>>;

/** Every row's stored amount as text: what editing starts from. */
export function seedAmountEdits(rows: AmountRow[]): AmountEdits {
  return Object.fromEntries(rows.map((row) => [row.id, String(row.amount)]));
}

/** The rows whose typed amount parses to a positive number that differs from the stored one. */
export function changedAmounts(rows: AmountRow[], edits: AmountEdits): AmountChange[] {
  const changed: AmountChange[] = [];
  for (const row of rows) {
    const raw = edits[row.id];
    if (raw === undefined) continue;
    const amount = parseDecimalInput(raw);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    if (amount === row.amount) continue;
    changed.push({ id: row.id, amount });
  }
  return changed;
}
