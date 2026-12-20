import type { Category } from "@arcula/shared-types";

/**
 * Where a category's transactions can move before it is deleted: another
 * category of the same type (an expense never lands under income), by name.
 */
export function moveTargetsFor(target: Category, categories: Category[]): Category[] {
  return categories
    .filter((c) => c.id !== target.id && c.type === target.type)
    .sort((a, b) => a.name.localeCompare(b.name));
}
