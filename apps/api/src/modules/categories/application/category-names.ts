import {
  SYSTEM_CATEGORY_NAMES,
  starterCategoryName,
  systemCategoryKind,
} from "@arcula/shared-utils";
import type { AppLocale } from "../../../shared/domain/locale";

export interface NamedCategory {
  id: string;
  name: string;
  type: string;
  starterKey: string | null;
}

/**
 * The name a category has in `locale` when it is one the app named: a system
 * category (the ledger's "Investimentos"/"Cofrinhos", whose name can't be
 * changed) or a starter the user never renamed. Null for the user's own.
 */
function nameIn(category: NamedCategory, locale: AppLocale): string | null {
  const kind = systemCategoryKind(category);
  if (kind) return SYSTEM_CATEGORY_NAMES[kind].names[locale];
  return category.starterKey ? starterCategoryName(category.starterKey, locale) : null;
}

/**
 * The renames that put the app-named categories in the user's language, so
 * every screen, export and assistant answer reads them in it. Categories the
 * user named keep their name. A rename that would give a category the name of
 * another of the same type (a "Food" next to the user's own "Alimentação") is
 * skipped, so no two categories end up looking the same. Pure; checked in
 * the given order.
 */
export function localizedRenames(
  categories: NamedCategory[],
  locale: AppLocale,
): Array<{ id: string; name: string }> {
  // How many categories hold each type+name, so a rename never lands on one.
  const holders = new Map<string, number>();
  const keyOf = (type: string, name: string) => `${type}:${name.trim().toLocaleLowerCase()}`;
  for (const c of categories) {
    const key = keyOf(c.type, c.name);
    holders.set(key, (holders.get(key) ?? 0) + 1);
  }
  const renames: Array<{ id: string; name: string }> = [];
  for (const category of categories) {
    const name = nameIn(category, locale);
    if (!name || name === category.name) continue;
    const from = keyOf(category.type, category.name);
    const to = keyOf(category.type, name);
    // The same word in another case is this category's own name, not a clash.
    if (to !== from && (holders.get(to) ?? 0) > 0) continue;
    holders.set(from, (holders.get(from) ?? 1) - 1);
    holders.set(to, (holders.get(to) ?? 0) + 1);
    renames.push({ id: category.id, name });
  }
  return renames;
}
