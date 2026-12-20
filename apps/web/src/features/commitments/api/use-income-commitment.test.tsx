import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useIncomeCommitment } from "./use-income-commitment";
import * as apiClientModule from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useIncomeCommitment", () => {
  it("fetches the commitment for the month + horizon", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue({ months: [] });
    const { result } = renderHook(() => useIncomeCommitment("2026-06", 6), {
      wrapper: createQueryWrapper(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith(
      "/commitments?from=2026-06&months=6",
    );
  });

  it("does not fetch without a month", () => {
    const spy = vi.spyOn(apiClientModule.apiClient, "get");
    renderHook(() => useIncomeCommitment(""), { wrapper: createQueryWrapper() });
    expect(spy).not.toHaveBeenCalled();
  });
});
