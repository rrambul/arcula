import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useReview } from "./use-review";
import * as apiClientModule from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

describe("useReview", () => {
  it("does not fetch on mount", () => {
    const spy = vi.spyOn(apiClientModule.apiClient, "get");
    const { result } = renderHook(() => useReview("2026-06"), { wrapper: createQueryWrapper() });
    expect(spy).not.toHaveBeenCalled();
    expect(result.current.hasResult).toBe(false);
  });

  it("generate() fetches the review for the month and locale", async () => {
    const data = {
      month: "2026-06",
      monthsAnalyzed: ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"],
      analysis: ["ok"],
      predictions: [],
      optimizations: [],
      watchouts: [],
      generatedAt: "",
    };
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(data);
    const { result } = renderHook(() => useReview("2026-06"), { wrapper: createQueryWrapper() });
    act(() => result.current.generate());
    await waitFor(() => expect(result.current.hasResult).toBe(true));
    expect(result.current.data).toEqual(data);
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith(
      expect.stringContaining("/review?month=2026-06&locale="),
    );
  });
});
