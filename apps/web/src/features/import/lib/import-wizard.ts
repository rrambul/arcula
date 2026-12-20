import { TransactionType, TransactionStatus } from "@arcula/shared-types";
import type { ImportPreview, ImportRow } from "@arcula/shared-types";
import type { ImportCommitInput } from "@arcula/shared-validators";
import { round2, toUtcMonth } from "@arcula/shared-utils";
import { parseMoneyInput } from "@/lib/money-input";
import { formatDayMonth } from "@/lib/month-label";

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

export const TARGET_NONE = "none";
export const TARGET_NEW = "new";

export interface NewCardDraft {
  name: string;
  brand: string;
  creditLimit: string;
  closingDay: string;
  dueDay: string;
}

export interface ImportWizardState {
  step: "upload" | "review";
  csv: string;
  fileName: string;
  /** TARGET_NONE, TARGET_NEW, or an existing card id. */
  target: string;
  rows: EditableRow[];
  newCard: NewCardDraft;
  /** What the parser could not read (skipped rows and the like), shown above the review. */
  warnings: string[];
  /** False when the AI was off and every category has to be picked by hand. */
  aiAssisted: boolean;
  result: ImportResult | null;
}

export interface ImportResult {
  transactions: number;
  installments: number;
  /** The `YYYY-MM` months the imported rows fall in, oldest first. */
  months: string[];
}

export const INITIAL_IMPORT_WIZARD: ImportWizardState = {
  step: "upload",
  csv: "",
  fileName: "",
  target: TARGET_NONE,
  rows: [],
  newCard: { name: "", brand: "", creditLimit: "", closingDay: "", dueDay: "" },
  warnings: [],
  aiAssisted: true,
  result: null,
};

export type ImportWizardAction =
  | { type: "fileSelected"; fileName: string }
  | { type: "csvLoaded"; csv: string }
  | { type: "targetChanged"; target: string }
  | { type: "newCardChanged"; patch: Partial<NewCardDraft> }
  | {
      type: "previewLoaded";
      preview: Pick<ImportPreview, "rows" | "detectedCard"> &
        Partial<Pick<ImportPreview, "warnings" | "aiAssisted">>;
    }
  | {
      type: "rowChanged";
      id: string;
      patch: Partial<Pick<EditableRow, "include" | "categoryId" | "type" | "expand">>;
    }
  | { type: "allToggled"; include: boolean }
  /** Gives the row's category to every included row like it (see `similarRowIds`). */
  | { type: "categoryAppliedToSimilar"; id: string }
  | { type: "backToUpload" }
  | { type: "imported"; result: ImportResult }
  | { type: "reset" };

export function importWizardReducer(
  state: ImportWizardState,
  action: ImportWizardAction,
): ImportWizardState {
  switch (action.type) {
    case "fileSelected":
      return { ...state, fileName: action.fileName };
    case "csvLoaded":
      return { ...state, csv: action.csv };
    case "targetChanged":
      return { ...state, target: action.target };
    case "newCardChanged":
      return { ...state, newCard: { ...state.newCard, ...action.patch } };
    case "previewLoaded": {
      const { rows, detectedCard, warnings = [], aiAssisted = true } = action.preview;
      const prefill = state.target === TARGET_NEW && detectedCard?.name;
      return {
        ...state,
        step: "review",
        warnings,
        aiAssisted,
        rows: rows.map((r) => ({
          ...r,
          include: !r.duplicate,
          categoryId: r.suggestedCategoryId ?? "",
          expand: false,
        })),
        newCard: prefill
          ? {
              ...state.newCard,
              name: state.newCard.name || (detectedCard.name ?? ""),
              brand: state.newCard.brand || (detectedCard.brand ?? ""),
            }
          : state.newCard,
      };
    }
    case "rowChanged":
      return {
        ...state,
        rows: state.rows.map((r) =>
          r.id === action.id
            ? // A new type has its own categories, so the old pick no longer applies.
              {
                ...r,
                ...action.patch,
                ...(action.patch.type !== undefined ? { categoryId: "" } : {}),
              }
            : r,
        ),
      };
    case "allToggled":
      return { ...state, rows: state.rows.map((r) => ({ ...r, include: action.include })) };
    case "categoryAppliedToSimilar": {
      const source = state.rows.find((r) => r.id === action.id);
      if (!source?.categoryId) return state;
      const targets = new Set(similarRowIds(state.rows, action.id));
      return {
        ...state,
        rows: state.rows.map((r) =>
          targets.has(r.id) ? { ...r, categoryId: source.categoryId } : r,
        ),
      };
    }
    case "backToUpload":
      return { ...state, step: "upload" };
    case "imported":
      return { ...state, result: action.result };
    case "reset":
      // The card choice (and a new card's details) carry over to the next import.
      return { ...INITIAL_IMPORT_WIZARD, target: state.target, newCard: state.newCard };
  }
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

export type CommitPlan =
  | { ok: true; payload: ImportCommitInput }
  | { ok: false; error: "noRows" }
  | { ok: false; error: "needCategory"; ids: string[] }
  | { ok: false; error: "newCardIncomplete" };

/**
 * The import request for the included rows, or why it can't be sent yet. The
 * new card's limit is read as typed in `locale` ("1.500,00" in Portuguese).
 */
export function buildCommitPayload(
  state: Pick<ImportWizardState, "rows" | "target" | "newCard">,
  locale = "pt-BR",
): CommitPlan {
  const { rows, target, newCard } = state;
  const includedRows = rows.filter((r) => r.include);
  if (includedRows.length === 0) return { ok: false, error: "noRows" };
  const missing = missingCategoryIds(rows);
  if (missing.length > 0) return { ok: false, error: "needCategory", ids: missing };

  const payload: ImportCommitInput = {
    rows: includedRows.map((r) => ({
      categoryId: r.categoryId,
      title: r.title,
      description: r.description,
      amount: r.amount,
      date: new Date(r.date),
      type: r.type,
      status:
        r.type === TransactionType.EXPENSE ? TransactionStatus.PAID : TransactionStatus.RECEIVED,
      installmentNumber: r.expand && r.installment ? r.installment.number : null,
      installmentTotal: r.expand && r.installment ? r.installment.total : null,
    })),
  };

  if (target === TARGET_NEW) {
    const creditLimit = parseMoneyInput(newCard.creditLimit, locale);
    const closingDay = Number(newCard.closingDay);
    const dueDay = Number(newCard.dueDay);
    if (!newCard.name.trim() || !(creditLimit > 0) || !(closingDay >= 1) || !(dueDay >= 1)) {
      return { ok: false, error: "newCardIncomplete" };
    }
    payload.newCard = {
      name: newCard.name.trim(),
      brand: newCard.brand.trim() || null,
      creditLimit,
      closingDay,
      dueDay,
    };
  } else if (target !== TARGET_NONE) {
    payload.creditCardId = target;
  }

  return { ok: true, payload };
}
