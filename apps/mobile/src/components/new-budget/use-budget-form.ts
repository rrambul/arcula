import { useCallback } from "react";
import type { BudgetGroup, BudgetGroupSource } from "@arcula/shared-types";

import { useFormFields } from "@/lib/use-form-fields";
import { assignedIdsFor } from "@arcula/shared-utils";
import { initialBudgetForm } from "./budget-form";

/**
 * Holds the budget form's fields in one state object. `existing` seeds the
 * fields and the assignment selection once per budget, also when it arrives
 * after the first render; a refetch keeps what the user picked.
 * `setSourceType` switches the tracked source and, when editing, swaps the
 * assignment selection to the budget's stored ids for that source.
 */
export function useBudgetForm(existing: BudgetGroup | undefined) {
  const { form, setField } = useFormFields(() => initialBudgetForm(existing), existing?.id);

  const setSourceType = useCallback(
    (sourceType: BudgetGroupSource) => {
      setField("sourceType", sourceType);
      // Seed the assignment selection from the group's stored IDs for the active source type.
      if (existing) setField("assigned", assignedIdsFor(existing, sourceType));
    },
    [existing, setField],
  );

  return { form, setField, setSourceType };
}
