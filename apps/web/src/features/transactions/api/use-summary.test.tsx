import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useMonthlySummary, useTrendSummary } from "./use-summary";
import * as apiClientModule from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";

vi.mock("@/lib/api-client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe("useMonthlySummary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches monthly summary successfully", async () => {
    const mockSummary = {
      month: "2026-06",
      totalIncome: 5000,
      totalExpenses: 3000,
      totalInvestments: 500,
      balance: 1500,
      plannedVsRealized: {
        plannedExpenses: 3500,
        realizedExpenses: 3000,
        plannedIncome: 5000,
        realizedIncome: 5000,
        overdueExpenses: 0,
        overdueIncome: 0,
      },
      expensesByCategory: [],
      receivablesByCategory: [],
    };

    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(mockSummary);

    const { result } = renderHook(() => useMonthlySummary("2026-06"), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(mockSummary);
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/summary?month=2026-06");
  });

  it("does not fetch when month is empty", async () => {
    const { result } = renderHook(() => useMonthlySummary(""), {
      wrapper: createQueryWrapper(),
    });

    expect(result.current.fetchStatus).toBe("idle");
    expect(apiClientModule.apiClient.get).not.toHaveBeenCalled();
  });

  it("handles fetch error", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockRejectedValue(new Error("Server error"));

    const { result } = renderHook(() => useMonthlySummary("2026-06"), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.error?.message).toBe("Server error");
  });
});

describe("useTrendSummary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches trend summary with default 6 months", async () => {
    const mockTrend = [
      {
        month: "2026-01",
        totalIncome: 5000,
        totalExpenses: 3000,
        totalInvestments: 0,
        balance: 2000,
        plannedExpenses: 0,
        realizedExpenses: 0,
        plannedIncome: 0,
        realizedIncome: 0,
      },
    ];

    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(mockTrend);

    const { result } = renderHook(() => useTrendSummary(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/summary/trend?months=6");
  });

  it("accepts custom month count", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue([]);

    const { result } = renderHook(() => useTrendSummary(12), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/summary/trend?months=12");
  });
});
