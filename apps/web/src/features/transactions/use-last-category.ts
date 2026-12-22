"use client";

import { useCallback, useEffect, useRef } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { TransactionType } from "@arcula/shared-types";
import type { CreateTransactionInput } from "@arcula/shared-validators";
import { createPersistedValue, usePersistedValue } from "@/lib/stores/persisted-store";
import { USER_DATA_PREFIX } from "@/lib/clear-user-data";
import {
  categoryToPrefill,
  parseLastCategories,
  rememberCategory,
  type LastCategories,
} from "./lib/transaction-form";

// Under the user-data prefix: the next person on this browser starts blank.
const lastCategoryStore = createPersistedValue<LastCategories>({
  key: `${USER_DATA_PREFIX}transactions:last-category`,
  initial: {},
  parse: parseLastCategories,
  serialize: (last) => JSON.stringify(last),
});

/**
 * Starts a new transaction on the category last used for its type, when there
 * is one and it still exists. `remember` records the category of a saved one;
 * `isPrefilled` tells whether the category is still the one filled in here
 * (not picked by the user), so the AI suggestion may still offer another.
 */
export function useLastCategory({
  form,
  open,
  isEditing,
  categories,
}: {
  form: Pick<UseFormReturn<CreateTransactionInput>, "watch" | "getValues" | "setValue">;
  open: boolean;
  isEditing: boolean;
  /** The categories of the form's type (a stable array). */
  categories: ReadonlyArray<{ id: string }>;
}) {
  const [last, setLast] = usePersistedValue(lastCategoryStore);
  const prefilled = useRef<string | null>(null);
  const { watch, getValues, setValue } = form;
  const type = watch("type");
  // Watched, so the dialog's reset on open (which blanks the field after this
  // effect has run) fills it again. A category is required, so blanking it by
  // hand also brings the last one back.
  const current = watch("categoryId");

  useEffect(() => {
    if (!open || isEditing) return;
    const id = categoryToPrefill(last, type, categories, current);
    if (id) {
      prefilled.current = id;
      setValue("categoryId", id);
    }
  }, [open, isEditing, type, categories, last, current, setValue]);

  const remember = useCallback(
    (savedType: TransactionType, categoryId: string) =>
      setLast(rememberCategory(last, savedType, categoryId)),
    [last, setLast],
  );

  const isPrefilled = useCallback(
    () => prefilled.current !== null && getValues("categoryId") === prefilled.current,
    [getValues],
  );

  return { remember, isPrefilled };
}
