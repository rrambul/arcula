/**
 * The categories the API files linked transactions under (an investment, an
 * aporte or resgate, a goal deposit), created for the user the first time one
 * is needed. The ledger finds them again by any of these names, case
 * insensitive, so a renamed one would stop being found and a new one would be
 * created next to it: the API keeps their name and type fixed, and the apps
 * mark them as automatic.
 */
export type SystemCategoryKind = "INVESTMENTS" | "INVESTMENT_WITHDRAWALS" | "FUND_DEPOSITS";

export const SYSTEM_CATEGORY_NAMES: Record<
  SystemCategoryKind,
  { type: "EXPENSE" | "RECEIVABLE"; names: { "pt-BR": string; en: string } }
> = {
  INVESTMENTS: { type: "EXPENSE", names: { "pt-BR": "Investimentos", en: "Investments" } },
  INVESTMENT_WITHDRAWALS: {
    type: "RECEIVABLE",
    names: { "pt-BR": "Resgates", en: "Withdrawals" },
  },
  FUND_DEPOSITS: { type: "EXPENSE", names: { "pt-BR": "Cofrinhos", en: "Goals" } },
};

/** Which system category this is, or null for one the user made. */
export function systemCategoryKind(category: {
  name: string;
  type: string;
}): SystemCategoryKind | null {
  const name = category.name.trim().toLocaleLowerCase();
  for (const [kind, def] of Object.entries(SYSTEM_CATEGORY_NAMES) as Array<
    [SystemCategoryKind, (typeof SYSTEM_CATEGORY_NAMES)[SystemCategoryKind]]
  >) {
    if (def.type !== category.type) continue;
    if (Object.values(def.names).some((n) => n.toLocaleLowerCase() === name)) return kind;
  }
  return null;
}

/** True for a category the ledger created and finds by name (see `SYSTEM_CATEGORY_NAMES`). */
export function isSystemCategory(category: { name: string; type: string }): boolean {
  return systemCategoryKind(category) !== null;
}
