import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useAllowance } from "./use-allowance";
import * as apiClientModule from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useAllowance", () => {
  it("fetches the allowance for the month with no margin by default", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue({ allowance: 0 });
    const { result } = renderHook(() => useAllowance("2026-09"), {
      wrapper: createQueryWrapper(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/allowance?month=2026-09&margin=0");
  });

  it("passes the safety margin through", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue({ allowance: 0 });
    const { result } = renderHook(() => useAllowance("2026-09", 10), {
      wrapper: createQueryWrapper(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith(
      "/allowance?month=2026-09&margin=10",
    );
  });

  it("does not fetch without a month", () => {
    const spy = vi.spyOn(apiClientModule.apiClient, "get");
    renderHook(() => useAllowance(""), { wrapper: createQueryWrapper() });
    expect(spy).not.toHaveBeenCalled();
  });
});
