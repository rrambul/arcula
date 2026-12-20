import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { apiClient } from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";
import { usePrefetchDashboardCards } from "./use-prefetch-dashboard-cards";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn().mockResolvedValue([]) },
}));

describe("usePrefetchDashboardCards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("starts the allowance, commitment and wishlist requests for the month", async () => {
    renderHook(() => usePrefetchDashboardCards("2026-11"), { wrapper: createQueryWrapper() });

    await waitFor(() => expect(apiClient.get).toHaveBeenCalledTimes(3));
    expect(apiClient.get).toHaveBeenCalledWith("/allowance?month=2026-11&margin=0");
    expect(apiClient.get).toHaveBeenCalledWith("/commitments?from=2026-11&months=6");
    expect(apiClient.get).toHaveBeenCalledWith("/purchase-wishlist");
  });

  it("asks for the allowance with the stored margin only, not the default first", async () => {
    localStorage.setItem("arcula:allowance:margin", "10");
    renderHook(() => usePrefetchDashboardCards("2026-11"), { wrapper: createQueryWrapper() });

    await waitFor(() => expect(apiClient.get).toHaveBeenCalledTimes(3));
    expect(apiClient.get).toHaveBeenCalledWith("/allowance?month=2026-11&margin=10");
    expect(apiClient.get).not.toHaveBeenCalledWith("/allowance?month=2026-11&margin=0");
  });
});
