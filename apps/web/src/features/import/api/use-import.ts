import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { ImportPreview, ImportCommitResult } from "@arcula/shared-types";
import type { ImportCommitInput } from "@arcula/shared-validators";

/**
 * Sends raw CSV to the server for AI column-mapping + categorization and returns
 * a reviewable preview. It never writes — the user confirms in the review step.
 */
export function useImportPreview() {
  return useMutation({
    mutationFn: (args: { csv: string; creditCardId?: string | null }) =>
      apiClient.post<ImportPreview>("/import/preview", args),
  });
}

/** Commits the reviewed rows: bulk transactions, installment plans and an optional new card. */
export function useCommitImport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: ImportCommitInput) =>
      apiClient.post<ImportCommitResult>("/import/commit", data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["transactions"] });
      void queryClient.invalidateQueries({ queryKey: ["installment-purchases"] });
      void queryClient.invalidateQueries({ queryKey: ["credit-cards"] });
      void queryClient.invalidateQueries({ queryKey: ["summary"] });
      void queryClient.invalidateQueries({ queryKey: ["allowance"] });
      void queryClient.invalidateQueries({ queryKey: ["allowance-months"] });
      void queryClient.invalidateQueries({ queryKey: ["income-commitment"] });
      void queryClient.invalidateQueries({ queryKey: ["credit-card-statements"] });
    },
  });
}
