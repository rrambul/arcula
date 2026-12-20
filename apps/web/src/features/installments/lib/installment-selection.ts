import type { InstallmentTransaction } from "../api/use-installments";

/** Pure helpers behind the parcela selection in the bulk editor. */

/** The purchase's parcelas in schedule order. */
export function sortedInstallmentRows(
  transactions: InstallmentTransaction[] | undefined,
): InstallmentTransaction[] {
  return [...(transactions ?? [])].sort(
    (a, b) => (a.installmentNumber ?? 0) - (b.installmentNumber ?? 0),
  );
}

/** Whether every row is selected (never true for an empty table). */
export function isAllSelected(selected: string[], rows: InstallmentTransaction[]): boolean {
  return rows.length > 0 && selected.length === rows.length;
}

/** The selection with one row added or removed. */
export function toggleSelection(selected: string[], id: string): string[] {
  return selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id];
}

/** Everything, or nothing once everything is already selected. */
export function toggleAllSelection(selected: string[], rows: InstallmentTransaction[]): string[] {
  return isAllSelected(selected, rows) ? [] : rows.map((r) => r.id);
}

/** Everything from the earliest unpaid parcela onward — "and the rest". Null when nothing is unpaid. */
export function remainingSelection(rows: InstallmentTransaction[]): string[] | null {
  const firstUnpaid = rows.find((r) => r.status !== "PAID");
  if (!firstUnpaid) return null;
  const from = firstUnpaid.installmentNumber ?? 0;
  return rows.filter((r) => (r.installmentNumber ?? 0) >= from).map((r) => r.id);
}
