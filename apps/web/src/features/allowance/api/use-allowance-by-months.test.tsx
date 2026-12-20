import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import {
  useAllowanceByMonths,
  allowanceMonthsFor,
  MAX_ALLOWANCE_MONTHS,
} from "./use-allowance-by-months";
import * as apiClientModule from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("allowanceMonthsFor", () => {
  it("drops months already past — their allowance is history", () => {
    expect(allowanceMonthsFor(["2026-05", "2026-09", "2026-10"], "2026-09")).toEqual([
      "2026-09",
      "2026-10",
    ]);
  });

  it("de-duplicates and sorts", () => {
    expect(allowanceMonthsFor(["2026-11", "2026-09", "2026-11"], "2026-09")).toEqual([
      "2026-09",
      "2026-11",
    ]);
  });

  it("covers a wishlist that runs more than a year out", () => {
    const months = [
      "2026-10",
      "2026-11",
      "2026-12",
      "2027-01",
      "2027-06",
      "2027-07",
      "2027-08",
      "2027-09",
      "2027-10",
      "2027-11",
      "2027-12",
    ];
    expect(allowanceMonthsFor(months, "2026-09")).toEqual(months);
  });

  it("caps the horizon two years out", () => {
    const many = Array.from(
      { length: 40 },
      (_, i) => `${2027 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`,
    );
    const months = allowanceMonthsFor(many, "2026-09");
    expect(months).toHaveLength(MAX_ALLOWANCE_MONTHS);
    expect(months[0]).toBe("2027-01");
  });
});

describe("useAllowanceByMonths", () => {
  it("asks for every month in one request and keys the answers by month", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue({
      months: [{ month: "2026-09" }, { month: "2026-10" }],
    });

    const { result } = renderHook(() => useAllowanceByMonths(["2026-09", "2026-10"], 5), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(apiClientModule.apiClient.get).toHaveBeenCalledTimes(1);
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith(
      "/allowance?months=2026-09,2026-10&margin=5",
    );
    expect(result.current.byMonth.get("2026-09")).toMatchObject({ month: "2026-09" });
    expect(result.current.byMonth.get("2026-10")).toMatchObject({ month: "2026-10" });
  });

  it("asks for nothing when there are no months", () => {
    const spy = vi.spyOn(apiClientModule.apiClient, "get");
    const { result } = renderHook(() => useAllowanceByMonths([]), {
      wrapper: createQueryWrapper(),
    });
    expect(spy).not.toHaveBeenCalled();
    expect(result.current.byMonth.size).toBe(0);
    expect(result.current.isLoading).toBe(false);
  });

  it("reports a failed load so the page can say so instead of showing no limit", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockRejectedValue(new Error("boom"));
    const { result } = renderHook(() => useAllowanceByMonths(["2026-09"]), {
      wrapper: createQueryWrapper(),
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.byMonth.size).toBe(0);
    expect(typeof result.current.refetch).toBe("function");
  });
});
