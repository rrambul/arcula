import { CategoryType } from "@arcula/shared-types";

export interface DefaultCategory {
  /**
   * Which starter this is, stable across languages. The API stores it on the
   * category it seeds, so the name can follow the user's language until they
   * rename it.
   */
  key: string;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
}

/** Bilingual starter-category definitions. `name` is resolved per locale. */
interface DefaultCategoryDef {
  key: string;
  nameEn: string;
  namePt: string;
  type: CategoryType;
  icon: string;
  color: string;
}

const EXPENSE_DEFS: DefaultCategoryDef[] = [
  {
    key: "housing",
    nameEn: "Housing",
    namePt: "Moradia",
    type: CategoryType.EXPENSE,
    icon: "🏠",
    color: "#6366f1",
  },
  {
    key: "food",
    nameEn: "Food",
    namePt: "Alimentação",
    type: CategoryType.EXPENSE,
    icon: "🍔",
    color: "#f97316",
  },
  {
    key: "transport",
    nameEn: "Transport",
    namePt: "Transporte",
    type: CategoryType.EXPENSE,
    icon: "🚗",
    color: "#06b6d4",
  },
  {
    key: "entertainment",
    nameEn: "Entertainment",
    namePt: "Lazer",
    type: CategoryType.EXPENSE,
    icon: "🎮",
    color: "#a855f7",
  },
  {
    key: "health",
    nameEn: "Health",
    namePt: "Saúde",
    type: CategoryType.EXPENSE,
    icon: "🏥",
    color: "#ef4444",
  },
  {
    key: "education",
    nameEn: "Education",
    namePt: "Educação",
    type: CategoryType.EXPENSE,
    icon: "📚",
    color: "#3b82f6",
  },
  {
    key: "shopping",
    nameEn: "Shopping",
    namePt: "Compras",
    type: CategoryType.EXPENSE,
    icon: "🛍️",
    color: "#ec4899",
  },
  {
    key: "other-expense",
    nameEn: "Other",
    namePt: "Outros",
    type: CategoryType.EXPENSE,
    icon: "📦",
    color: "#6b7280",
  },
];

const RECEIVABLE_DEFS: DefaultCategoryDef[] = [
  {
    key: "salary",
    nameEn: "Salary",
    namePt: "Salário",
    type: CategoryType.RECEIVABLE,
    icon: "💼",
    color: "#22c55e",
  },
  {
    key: "freelance",
    nameEn: "Freelance",
    namePt: "Freelance",
    type: CategoryType.RECEIVABLE,
    icon: "💻",
    color: "#14b8a6",
  },
  {
    key: "bonus",
    nameEn: "Bonus",
    namePt: "Bônus",
    type: CategoryType.RECEIVABLE,
    icon: "🎁",
    color: "#f59e0b",
  },
  {
    key: "investment-income",
    nameEn: "Investment Income",
    namePt: "Rendimentos",
    type: CategoryType.RECEIVABLE,
    icon: "📈",
    color: "#8b5cf6",
  },
  {
    key: "other-income",
    nameEn: "Other",
    namePt: "Outros",
    type: CategoryType.RECEIVABLE,
    icon: "📦",
    color: "#6b7280",
  },
];

const ALL_DEFS = [...EXPENSE_DEFS, ...RECEIVABLE_DEFS];

function localize(defs: DefaultCategoryDef[], locale?: string): DefaultCategory[] {
  const pt = !!locale && locale.toLowerCase().startsWith("pt");
  return defs.map((d) => ({
    key: d.key,
    name: pt ? d.namePt : d.nameEn,
    type: d.type,
    icon: d.icon,
    color: d.color,
  }));
}

/**
 * Default starter categories, localized for the given locale.
 * A `pt`-prefixed locale (e.g. "pt-BR") yields Portuguese names; anything else
 * (or no locale) yields English.
 */
export function getDefaultCategories(locale?: string): DefaultCategory[] {
  return localize(ALL_DEFS, locale);
}

/**
 * The name of a starter category in `locale` (Portuguese for a `pt` locale,
 * English otherwise), or null for a key that is not a starter's.
 */
export function starterCategoryName(key: string, locale?: string): string | null {
  const def = ALL_DEFS.find((d) => d.key === key);
  if (!def) return null;
  return !!locale && locale.toLowerCase().startsWith("pt") ? def.namePt : def.nameEn;
}

// English exports kept for backward compatibility.
export const DEFAULT_EXPENSE_CATEGORIES: DefaultCategory[] = localize(EXPENSE_DEFS);
export const DEFAULT_RECEIVABLE_CATEGORIES: DefaultCategory[] = localize(RECEIVABLE_DEFS);
export const DEFAULT_CATEGORIES: DefaultCategory[] = localize(ALL_DEFS);
