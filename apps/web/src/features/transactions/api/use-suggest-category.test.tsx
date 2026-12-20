import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { TransactionType } from "@arcula/shared-types";
import { useSuggestCategory } from "./use-suggest-category";
import * as apiClientModule from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";

vi.mock("@/lib/api-client", () => ({
  apiClient: { post: vi.fn() },
}));

beforeEach(() => vi.clearAllMocks());

describe("useSuggestCategory", () => {
  it("posts the title/type to /categorize and returns the suggestion", async () => {
    const suggestion = { categoryId: "c1", categoryName: "Transport", confidence: 0.9 };
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue(suggestion);
    const { result } = renderHook(() => useSuggestCategory(), { wrapper: createQueryWrapper() });
    result.current.mutate({ title: "Uber", type: TransactionType.EXPENSE });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(suggestion);
    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith("/categorize", {
      title: "Uber",
      type: TransactionType.EXPENSE,
    });
  });
});
