import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import {
  useFunds,
  useCreateFund,
  useUpdateFund,
  useDeleteFund,
  useAddContribution,
  useFundSpending,
} from "./use-funds";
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

describe("useFunds", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches funds successfully", async () => {
    const mockFunds = [
      { id: "1", name: "Emergency", amount: 5000 },
      { id: "2", name: "Vacation", amount: 3000 },
    ];

    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(mockFunds);

    const { result } = renderHook(() => useFunds(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(mockFunds);
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/funds");
  });

  it("handles fetch error", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockRejectedValue(new Error("Failed"));

    const { result } = renderHook(() => useFunds(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.error?.message).toBe("Failed");
  });
});

describe("useFundSpending", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("waits until the list is opened", () => {
    renderHook(() => useFundSpending("fund-1", false), { wrapper: createQueryWrapper() });
    expect(apiClientModule.apiClient.get).not.toHaveBeenCalled();
  });

  it("fetches the goal's spending from every month", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue([]);
    const { result } = renderHook(() => useFundSpending("fund-1", true), {
      wrapper: createQueryWrapper(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/transactions?fundId=fund-1");
  });
});

describe("useCreateFund", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates fund successfully", async () => {
    const newFund = { id: "3", name: "New Car" };
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue(newFund);

    const { result } = renderHook(() => useCreateFund(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({
      name: "New Car",
      amount: 20000,
      date: new Date("2026-06-01"),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith(
      "/funds?locale=en",
      expect.objectContaining({ name: "New Car" }),
    );
  });
});

describe("useUpdateFund", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates fund successfully", async () => {
    const updated = { id: "fund-1", name: "Updated Emergency" };
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue(updated);

    const { result } = renderHook(() => useUpdateFund(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({
      id: "fund-1",
      data: { name: "Updated Emergency" },
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith(
      "/funds/fund-1",
      expect.objectContaining({ name: "Updated Emergency" }),
    );
  });
});

describe("useDeleteFund", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deletes fund successfully", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);

    const { result } = renderHook(() => useDeleteFund(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate("fund-123");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.delete).toHaveBeenCalledWith("/funds/fund-123");
  });
});

describe("useAddContribution", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("adds contribution to fund successfully", async () => {
    const updatedFund = { id: "1", name: "Emergency" };
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue(updatedFund);

    const { result } = renderHook(() => useAddContribution(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({
      fundId: "fund-1",
      data: { amount: 500, date: new Date("2026-07-01"), isPlanned: false },
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith(
      "/funds/fund-1/contributions?locale=en",
      { amount: 500, date: expect.any(Date), isPlanned: false },
    );
  });
});
