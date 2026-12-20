import type { Transaction } from "@arcula/shared-types";

import { useFormFields } from "@/lib/use-form-fields";
import { initialTransactionForm } from "./transaction-form";

/**
 * Holds the transaction form's fields in one state object. `existing` seeds it
 * once per row: on the first render if it is already there, else when it first
 * arrives (an edit whose row had to be fetched). A later refetch of the same
 * row does not reset what the user typed.
 */
export function useTransactionForm(existing: Transaction | undefined) {
  return useFormFields(() => initialTransactionForm(existing), existing?.id);
}
