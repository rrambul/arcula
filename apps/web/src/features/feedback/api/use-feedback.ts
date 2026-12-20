import { useMutation } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { Feedback } from "@arcula/shared-types";
import type { CreateFeedbackInput } from "@arcula/shared-validators";

export function useSubmitFeedback() {
  return useMutation({
    mutationFn: (data: CreateFeedbackInput) => apiClient.post<Feedback>("/feedback", data),
    // The dialog shows its own "couldn't send your feedback" message.
    meta: { suppressErrorToast: true },
  });
}
