import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { createQueryWrapper } from "@/test-utils";
import { renderMutationHook } from "@/test-utils/invalidation";
import { FeedbackType } from "@arcula/shared-types";

vi.mock("@/lib/api-client", () => ({
  apiClient: { post: vi.fn(() => Promise.resolve({ id: "fb-1" })) },
}));

import { apiClient } from "@/lib/api-client";
import { useSubmitFeedback } from "./use-feedback";

describe("useSubmitFeedback", () => {
  beforeEach(() => vi.clearAllMocks());

  it("posts the feedback payload to /feedback", async () => {
    const { result } = renderHook(() => useSubmitFeedback(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({ type: FeedbackType.BUG, message: "broken" });

    await waitFor(() =>
      expect(apiClient.post).toHaveBeenCalledWith("/feedback", {
        type: FeedbackType.BUG,
        message: "broken",
      }),
    );
  });

  it("opts out of the global error toast, since the dialog shows its own message", () => {
    const { result, queryClient } = renderMutationHook(() => useSubmitFeedback());
    result.current.mutate({ type: FeedbackType.BUG, message: "broken" });
    const mutation = queryClient.getMutationCache().getAll()[0];
    expect(mutation?.meta?.suppressErrorToast).toBe(true);
  });
});
