import { CategoryType } from "@arcula/shared-types";

export interface DefaultCategory {
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
}

/** Bilingual starter-category definitions. `name` is resolved per locale. */
interface DefaultCategoryDef {
  nameEn: string;
  namePt: string;
  type: CategoryType;
  icon: string;
  color: string;
}

const EXPENSE_DEFS: DefaultCategoryDef[] = [
  {
    nameEn: "Housing",
    namePt: "Moradia",
    type: CategoryType.EXPENSE,
    icon: "🏠",
    color: "#6366f1",
  },
  {
    nameEn: "Food",
    namePt: "Alimentação",
    type: CategoryType.EXPENSE,
    icon: "🍔",
    color: "#f97316",
  },
  {
    nameEn: "Transport",
    namePt: "Transporte",
    type: CategoryType.EXPENSE,
    icon: "🚗",
    color: "#06b6d4",
  },
  {
    nameEn: "Entertainment",
    namePt: "Lazer",
    type: CategoryType.EXPENSE,
    icon: "🎮",
    color: "#a855f7",
  },
  {
    nameEn: "Health",
    namePt: "Saúde",
    type: CategoryType.EXPENSE,
    icon: "🏥",
    color: "#ef4444",
  },
  {
    nameEn: "Education",
    namePt: "Educação",
    type: CategoryType.EXPENSE,
    icon: "📚",
    color: "#3b82f6",
  },
  {
    nameEn: "Shopping",
    namePt: "Compras",
    type: CategoryType.EXPENSE,
    icon: "🛍️",
    color: "#ec4899",
  },
  {
    nameEn: "Other",
    namePt: "Outros",
    type: CategoryType.EXPENSE,
    icon: "📦",
    color: "#6b7280",
  },
];

const RECEIVABLE_DEFS: DefaultCategoryDef[] = [
  {
    nameEn: "Salary",
    namePt: "Salário",
    type: CategoryType.RECEIVABLE,
    icon: "💼",
    color: "#22c55e",
  },
  {
    nameEn: "Freelance",
    namePt: "Freelance",
    type: CategoryType.RECEIVABLE,
    icon: "💻",
    color: "#14b8a6",
  },
  {
    nameEn: "Bonus",
    namePt: "Bônus",
    type: CategoryType.RECEIVABLE,
    icon: "🎁",
    color: "#f59e0b",
  },
  {
    nameEn: "Investment Income",
    namePt: "Rendimentos",
    type: CategoryType.RECEIVABLE,
    icon: "📈",
    color: "#8b5cf6",
  },
  {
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

// English exports kept for backward compatibility.
export const DEFAULT_EXPENSE_CATEGORIES: DefaultCategory[] = localize(EXPENSE_DEFS);
export const DEFAULT_RECEIVABLE_CATEGORIES: DefaultCategory[] = localize(RECEIVABLE_DEFS);
export const DEFAULT_CATEGORIES: DefaultCategory[] = localize(ALL_DEFS);
