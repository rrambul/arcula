import type { ImportPreview } from "@arcula/shared-types";
import { similarRowIds, type EditableRow } from "./import-rows";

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
