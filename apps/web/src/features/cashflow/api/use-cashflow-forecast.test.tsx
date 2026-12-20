import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useCashflowForecast } from "./use-cashflow-forecast";
import * as apiClientModule from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

describe("useCashflowForecast", () => {
  it("does not fetch on mount", () => {
    const spy = vi.spyOn(apiClientModule.apiClient, "get");
    const { result } = renderHook(() => useCashflowForecast("2026-06"), {
      wrapper: createQueryWrapper(),
    });
    expect(spy).not.toHaveBeenCalled();
    expect(result.current.hasResult).toBe(false);
  });

  it("generate() projects cashflow for the month and locale", async () => {
    const data = {
      month: "2026-06",
      currentPosition: 0,
      expectedInflows: 0,
      expectedOutflows: 0,
      projectedEndBalance: 0,
      summary: "",
      generatedAt: "",
    };
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(data);
    const { result } = renderHook(() => useCashflowForecast("2026-06"), {
      wrapper: createQueryWrapper(),
    });
    act(() => result.current.generate());
    await waitFor(() => expect(result.current.hasResult).toBe(true));
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith(
      expect.stringContaining("/cashflow-forecast?month=2026-06&locale="),
    );
  });
});
