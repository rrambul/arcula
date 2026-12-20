import { useMutation } from "@tanstack/react-query";
import type { CategorySuggestion } from "@arcula/shared-types";
import type { TransactionType } from "@arcula/shared-types";
import { apiClient } from "@/lib/api-client";

interface SuggestArgs {
  title: string;
  description?: string | null;
  type: TransactionType;
}

/**
 * Asks the backend (fast model) to suggest a category for a transaction title.
 * A mutation, not a query — triggered explicitly (e.g. on title blur) so we
 * only spend tokens when it's useful.
 */
export function useSuggestCategory() {
  return useMutation({
    mutationFn: (args: SuggestArgs) => apiClient.post<CategorySuggestion>("/categorize", args),
  });
}
