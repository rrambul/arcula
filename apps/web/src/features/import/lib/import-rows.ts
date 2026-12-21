import { TransactionType } from "@arcula/shared-types";
import type { ImportRow } from "@arcula/shared-types";
import { round2, toUtcMonth } from "@arcula/shared-utils";
import { formatDayMonth } from "@/lib/month-label";

/** The review step's rows: what each row holds and the helpers the table, cards and footer read. */

export interface EditableRow extends ImportRow {
  /** Whether to include this row in the import. */
  include: boolean;
  /** The chosen category id (starts from the AI suggestion). */
  categoryId: string;
  /** Expand a detected installment into a full multi-month plan. */
  expand: boolean;
}

/** What a review row (table row or phone card) reports back to the wizard. */
export interface ImportRowHandlers {
  onToggle: (id: string, include: boolean) => void;
  onCategoryChange: (id: string, categoryId: string) => void;
  onApplyToSimilar: (id: string) => void;
  onTypeChange: (id: string, type: TransactionType) => void;
  onExpandChange: (id: string, expand: boolean) => void;
}

/** The DOM id of a row's category select, so the wizard can take the user to it. */
export function categorySelectId(rowId: string): string {
  return `import-category-${rowId}`;
}

/** Whether a picked or dropped file is a CSV, by its extension or its type. */
export function isCsvFile(file: Pick<File, "name" | "type">): boolean {
  return file.name.toLowerCase().endsWith(".csv") || file.type === "text/csv";
}

/**
 * The amount's text classes: income in the app's income green, an expense in
 * the plain text color (as on Transactions), and a row left out struck through
 * and muted, while its controls keep full contrast.
 */
export function reviewAmountClass(row: Pick<EditableRow, "include" | "type">): string {
  if (!row.include) return "text-muted-foreground line-through";
  return row.type === TransactionType.RECEIVABLE ? "text-emerald-700 dark:text-emerald-400" : "";
}

/**
 * A row's date (`YYYY-MM-DD`) in the UI's language: "05 nov" / "Nov 05", with
 * the year when the statement crosses one ("05 de nov. de 2025"). Read in UTC
 * so the 1st never shows as the day before.
 */
export function reviewDateLabel(date: string, locale: string, withYear: boolean): string {
  const value = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(value.getTime())) return date;
  if (!withYear) return formatDayMonth(value, locale);
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(value);
}

/** The included rows that still have no category, in table order. */
export function missingCategoryIds(rows: EditableRow[]): string[] {
  return rows.filter((r) => r.include && !r.categoryId).map((r) => r.id);
}

/**
 * A statement title reduced to what repeats between purchases at one place:
 * lower case, no accents, and no word that carries a digit (a trip or order
 * code), so "UBER *TRIP 1A2B" and "Uber *Trip 9F3C" match.
 */
export function normalizeTitle(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word !== "" && !/\d/.test(word))
    .join(" ");
}

/**
 * The other included rows of the same type and the same normalized title whose
 * category differs from this row's: the rows "apply to similar" would change.
 * Empty when the row has no category to give.
 */
export function similarRowIds(rows: EditableRow[], id: string): string[] {
  const source = rows.find((r) => r.id === id);
  if (!source?.categoryId) return [];
  const key = normalizeTitle(source.title);
  if (!key) return [];
  return rows
    .filter(
      (r) =>
        r.id !== id &&
        r.include &&
        r.type === source.type &&
        r.categoryId !== source.categoryId &&
        normalizeTitle(r.title) === key,
    )
    .map((r) => r.id);
}

/**
 * The included rows' count and their expense and income sums, shown before the
 * import so the user sees what goes into the books. Display only: nothing
 * stored is computed from it.
 */
export function includedTotals(rows: EditableRow[]): {
  count: number;
  expenses: number;
  income: number;
} {
  let count = 0;
  let expenses = 0;
  let income = 0;
  for (const r of rows) {
    if (!r.include) continue;
    count += 1;
    if (r.type === TransactionType.EXPENSE) expenses += r.amount;
    else income += r.amount;
  }
  return { count, expenses: round2(expenses), income: round2(income) };
}

/** The `YYYY-MM` months the included rows fall in, oldest first. */
export function importedMonths(rows: EditableRow[]): string[] {
  const months = new Set(rows.filter((r) => r.include).map((r) => toUtcMonth(r.date)));
  return [...months].sort();
}

/** Whether the rows' dates cross a year, so a short date would be ambiguous without one. */
export function rowsSpanYears(rows: Pick<EditableRow, "date">[]): boolean {
  return new Set(rows.map((r) => r.date.slice(0, 4))).size > 1;
}
