import { CategoryType } from "@arcula/shared-types";
import type { Category } from "@arcula/shared-types";

import type { CategoryInput } from "@/api/use-finances";
import { COLOR_PALETTE } from "@/components/ui";

/** Every field the category form edits, as the inputs hold them. */
export interface CategoryFormState {
  name: string;
  type: CategoryType;
  color: string;
  /** The emoji, or "" for none. */
  icon: string;
}

/** The form's starting values: an expense in the first palette color, prefilled when editing. */
export function initialCategoryForm(existing?: Category): CategoryFormState {
  return {
    name: existing?.name ?? "",
    type: existing?.type ?? CategoryType.EXPENSE,
    color: existing?.color ?? COLOR_PALETTE[0],
    icon: existing?.icon ?? "",
  };
}

/** True when the form has a name and nothing is in flight. */
export function canSaveCategory(form: CategoryFormState, busy: boolean): boolean {
  return form.name.trim().length > 0 && !busy;
}

/** Builds the create/update payload; a blank icon goes out as null. */
export function buildCategoryPayload(form: CategoryFormState): CategoryInput {
  return {
    name: form.name.trim(),
    type: form.type,
    color: form.color,
    icon: form.icon.trim() || null,
  };
}
