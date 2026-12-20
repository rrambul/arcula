import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useBudgetRecommendations } from "./use-budget-recommendations";
import * as apiClientModule from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

describe("useBudgetRecommendations", () => {
  it("does not fetch on mount", () => {
    const spy = vi.spyOn(apiClientModule.apiClient, "get");
    const { result } = renderHook(() => useBudgetRecommendations("2026-06"), {
      wrapper: createQueryWrapper(),
    });
    expect(spy).not.toHaveBeenCalled();
    expect(result.current.hasResult).toBe(false);
  });

  it("generate() fetches recommendations for the month and locale", async () => {
    const data = { month: "2026-06", recommendations: [], generatedAt: "" };
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(data);
    const { result } = renderHook(() => useBudgetRecommendations("2026-06"), {
      wrapper: createQueryWrapper(),
    });
    act(() => result.current.generate());
    await waitFor(() => expect(result.current.hasResult).toBe(true));
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith(
      expect.stringContaining("/budget-recommendations?month=2026-06&locale="),
    );
  });
});
