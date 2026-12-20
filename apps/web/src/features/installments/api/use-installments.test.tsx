import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import {
  useInstallmentPurchases,
  useCreateInstallmentPurchase,
  useUpdateInstallmentPurchase,
  useDeleteInstallmentPurchase,
  useConfirmInstallmentPurchase,
  useBulkUpdateInstallmentTransactions,
  useBulkDeleteInstallmentTransactions,
  useRescheduleInstallmentPurchase,
} from "./use-installments";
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

describe("useInstallmentPurchases", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches installment purchases successfully", async () => {
    const mockData = [
      {
        id: "1",
        title: "TV",
        totalAmount: 3000,
        installments: 12,
        transactions: [],
        paidCount: 3,
      },
    ];

    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(mockData);

    const { result } = renderHook(() => useInstallmentPurchases(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(mockData);
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/installment-purchases");
  });

  it("handles fetch error", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockRejectedValue(new Error("Failed"));

    const { result } = renderHook(() => useInstallmentPurchases(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.error?.message).toBe("Failed");
  });
});

describe("useCreateInstallmentPurchase", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates installment purchase successfully", async () => {
    const newPurchase = { id: "2", title: "Phone" };
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue(newPurchase);

    const { result } = renderHook(() => useCreateInstallmentPurchase(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({
      categoryId: "cat-1",
      title: "Phone",
      totalAmount: 5000,
      numInstallments: 10,
      firstInstallmentDate: new Date("2026-06-01"),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith(
      "/installment-purchases",
      expect.objectContaining({ title: "Phone" }),
    );
  });
});

describe("useUpdateInstallmentPurchase", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates installment purchase successfully", async () => {
    const updated = { id: "inst-1", title: "Updated TV" };
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue(updated);

    const { result } = renderHook(() => useUpdateInstallmentPurchase(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({
      id: "inst-1",
      data: { title: "Updated TV" },
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith(
      "/installment-purchases/inst-1",
      expect.objectContaining({ title: "Updated TV" }),
    );
  });
});

describe("useDeleteInstallmentPurchase", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deletes installment purchase successfully", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);

    const { result } = renderHook(() => useDeleteInstallmentPurchase(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate("inst-123");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.delete).toHaveBeenCalledWith(
      "/installment-purchases/inst-123",
    );
  });
});

describe("the plan-shaping mutations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("confirms a planned purchase", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue({ id: "p1" });

    const { result } = renderHook(() => useConfirmInstallmentPurchase(), {
      wrapper: createQueryWrapper(),
    });
    result.current.mutate({ id: "p1", data: { markElapsedAsPaid: true } });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith(
      "/installment-purchases/p1/confirm",
      { markElapsedAsPaid: true },
    );
  });

  it("bulk-edits the selected installments", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ updated: 3 });

    const { result } = renderHook(() => useBulkUpdateInstallmentTransactions(), {
      wrapper: createQueryWrapper(),
    });
    result.current.mutate({
      id: "p1",
      data: { select: { ids: ["t1"] }, patch: { categoryId: "c1" } },
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith(
      "/installment-purchases/p1/transactions",
      { select: { ids: ["t1"] }, patch: { categoryId: "c1" } },
    );
  });

  it("bulk-deletes through POST, since the selector travels in the body", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue({
      deleted: 2,
      numInstallments: 4,
      totalAmount: 400,
    });

    const { result } = renderHook(() => useBulkDeleteInstallmentTransactions(), {
      wrapper: createQueryWrapper(),
    });
    result.current.mutate({ id: "p1", data: { select: { fromInstallment: 5 } } });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith(
      "/installment-purchases/p1/transactions/bulk-delete",
      { select: { fromInstallment: 5 } },
    );
  });

  it("reschedules a plan", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue({ id: "p1" });

    const { result } = renderHook(() => useRescheduleInstallmentPurchase(), {
      wrapper: createQueryWrapper(),
    });
    result.current.mutate({ id: "p1", data: { numInstallments: 6 } });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith(
      "/installment-purchases/p1/reschedule",
      { numInstallments: 6 },
    );
  });
});
