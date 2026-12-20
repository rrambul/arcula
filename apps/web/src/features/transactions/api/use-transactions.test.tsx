import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { Transaction } from "@arcula/shared-types";
import { TransactionType, TransactionStatus } from "@arcula/shared-types";
import {
  useTransactions,
  useCreateTransaction,
  useUpdateTransaction,
  useDeleteTransaction,
  useDeleteRecurringGroup,
  useMarkTransactionsPaid,
  useCopyMonth,
  onlyMonthChanged,
} from "./use-transactions";
import * as apiClientModule from "@/lib/api-client";
import { createQueryWrapper } from "@/test-utils";
import { renderMutationHook } from "@/test-utils/invalidation";

vi.mock("@/lib/api-client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe("useTransactions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches transactions successfully", async () => {
    const mockTransactions: Transaction[] = [
      {
        id: "1",
        userId: "user-1",
        categoryId: "cat-1",
        creditCardId: null,
        installmentPurchaseId: null,
        installmentNumber: null,
        recurringGroupId: null,
        recurrenceFrequency: null,
        tags: [],
        fundId: null,
        investmentId: null,
        investmentMovementId: null,
        fundContributionId: null,
        creditCardName: null,
        installmentIsPlanned: false,
        title: "Lunch",
        description: null,
        amount: 45,
        date: new Date(),
        type: TransactionType.EXPENSE,
        status: TransactionStatus.PAID,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(mockTransactions);

    const { result } = renderHook(() => useTransactions(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(mockTransactions);
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/transactions");
  });

  it("passes month filter as query param", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue([]);

    const { result } = renderHook(() => useTransactions({ month: "2026-06" }), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/transactions?month=2026-06");
  });

  it("handles fetch error", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockRejectedValue(new Error("Network error"));

    const { result } = renderHook(() => useTransactions(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.error?.message).toBe("Network error");
  });

  it("keeps the last month's rows on screen while the next month loads", async () => {
    const get = vi.spyOn(apiClientModule.apiClient, "get");
    get.mockResolvedValueOnce([{ id: "june" }]);
    const { result, rerender } = renderHook(
      ({ month }) =>
        useTransactions({ month, type: TransactionType.EXPENSE }, { keepPreviousMonth: true }),
      { wrapper: createQueryWrapper(), initialProps: { month: "2026-06" } },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    get.mockReturnValueOnce(new Promise(() => {}));
    rerender({ month: "2026-07" });
    expect(result.current.isPlaceholderData).toBe(true);
    expect(result.current.data).toEqual([{ id: "june" }]);
  });

  it("does not fetch while disabled", () => {
    const get = vi.spyOn(apiClientModule.apiClient, "get");
    renderHook(() => useTransactions({ month: "2026-06" }, { enabled: false }), {
      wrapper: createQueryWrapper(),
    });
    expect(get).not.toHaveBeenCalled();
  });
});

describe("onlyMonthChanged", () => {
  it("is true when the same rows are asked for in another month", () => {
    expect(
      onlyMonthChanged(
        { month: "2026-06", type: TransactionType.EXPENSE },
        { month: "2026-07", type: TransactionType.EXPENSE },
      ),
    ).toBe(true);
  });

  it("is false when the type changed, or there is no month to compare", () => {
    expect(
      onlyMonthChanged(
        { month: "2026-06", type: TransactionType.EXPENSE },
        { month: "2026-06", type: TransactionType.RECEIVABLE },
      ),
    ).toBe(false);
    expect(onlyMonthChanged(undefined, { month: "2026-06" })).toBe(false);
    expect(onlyMonthChanged({ categoryId: "a" }, { categoryId: "a" })).toBe(false);
  });
});

describe("useCreateTransaction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates transaction successfully", async () => {
    const newTx = { id: "2", title: "Groceries" };
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue(newTx);

    const { result } = renderHook(() => useCreateTransaction(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({
      categoryId: "cat-1",
      title: "Groceries",
      amount: 100,
      date: new Date(),
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PAID,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith(
      "/transactions",
      expect.objectContaining({ title: "Groceries" }),
    );
  });
});

describe("useUpdateTransaction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates transaction successfully", async () => {
    const updated = { id: "tx-1", title: "Updated Lunch" };
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue(updated);

    const { result } = renderHook(() => useUpdateTransaction(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({
      id: "tx-1",
      data: { title: "Updated Lunch" },
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith(
      "/transactions/tx-1",
      expect.objectContaining({ title: "Updated Lunch" }),
    );
  });
});

describe("useDeleteTransaction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deletes transaction successfully", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);

    const { result } = renderHook(() => useDeleteTransaction(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate("tx-123");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.delete).toHaveBeenCalledWith("/transactions/tx-123");
  });
});

describe("useCopyMonth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("posts the source and destination months", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue({
      copied: 3,
      skipped: 1,
    });

    const { result } = renderHook(() => useCopyMonth(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({ fromMonth: "2026-01", toMonth: "2026-02" });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith("/transactions/copy-month", {
      fromMonth: "2026-01",
      toMonth: "2026-02",
    });
    expect(result.current.data).toEqual({ copied: 3, skipped: 1 });
  });
});

describe("useDeleteRecurringGroup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deletes recurring group successfully", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);

    const { result } = renderHook(() => useDeleteRecurringGroup(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate("group-abc");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.delete).toHaveBeenCalledWith(
      "/transactions/recurring/group-abc",
    );
  });
});

describe("useMarkTransactionsPaid", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends the whole batch in one request", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ updated: 2 });

    const { result } = renderHook(() => useMarkTransactionsPaid(), {
      wrapper: createQueryWrapper(),
    });

    const items = [
      { id: "a", status: TransactionStatus.PAID },
      { id: "b", status: TransactionStatus.RECEIVED },
    ];
    result.current.mutate(items);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.patch).toHaveBeenCalledTimes(1);
    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith("/transactions/status", { items });
  });

  it("stays at one request for a bill too big for the per-second rate limit", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ updated: 56 });

    const { result } = renderHook(() => useMarkTransactionsPaid(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate(
      Array.from({ length: 56 }, (_, i) => ({ id: `tx-${i}`, status: TransactionStatus.PAID })),
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.patch).toHaveBeenCalledTimes(1);
  });
});

const TRANSACTION_VIEWS = [
  ["transactions"],
  ["summary"],
  ["allowance"],
  ["allowance-months"],
  ["income-commitment"],
  ["credit-card-statements"],
];

describe("transaction cache invalidation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const newTx = {
    categoryId: "cat-1",
    title: "Groceries",
    amount: 100,
    date: new Date("2026-06-10"),
    type: TransactionType.EXPENSE,
    status: TransactionStatus.PAID,
  };

  it("refreshes the list and the dashboard summary after a create", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue({ id: "tx-1" });

    const { result, invalidatedKeys } = renderMutationHook(() => useCreateTransaction());
    result.current.mutate(newTx);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidatedKeys()).toEqual([...TRANSACTION_VIEWS]);
  });

  it("refreshes the list, the summary and the parent purchase after an update", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "tx-1" });

    const { result, invalidatedKeys } = renderMutationHook(() => useUpdateTransaction());
    result.current.mutate({ id: "tx-1", data: { amount: 250 } });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    // Re-pricing an installment payment changes its purchase's total too.
    expect(invalidatedKeys()).toEqual([...TRANSACTION_VIEWS, ["installment-purchases"]]);
  });

  it("refreshes the list, the summary and the parent purchase after a delete", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);

    const { result, invalidatedKeys } = renderMutationHook(() => useDeleteTransaction());
    result.current.mutate("tx-1");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidatedKeys()).toEqual([...TRANSACTION_VIEWS, ["installment-purchases"]]);
  });

  it("refreshes the list and the summary after deleting a recurring group", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);

    const { result, invalidatedKeys } = renderMutationHook(() => useDeleteRecurringGroup());
    result.current.mutate("group-abc");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidatedKeys()).toEqual([...TRANSACTION_VIEWS]);
  });

  it("refreshes the list and the summary after copying a month", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue({ copied: 3, skipped: 1 });

    const { result, invalidatedKeys } = renderMutationHook(() => useCopyMonth());
    result.current.mutate({ fromMonth: "2026-01", toMonth: "2026-02" });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidatedKeys()).toEqual([...TRANSACTION_VIEWS]);
  });

  it("invalidates once for a whole paid batch, not once per transaction", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ updated: 3 });

    const { result, invalidatedKeys } = renderMutationHook(() => useMarkTransactionsPaid());
    result.current.mutate([
      { id: "a", status: TransactionStatus.PAID },
      { id: "b", status: TransactionStatus.PAID },
      { id: "c", status: TransactionStatus.PAID },
    ]);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.patch).toHaveBeenCalledTimes(1);
    expect(invalidatedKeys()).toEqual([...TRANSACTION_VIEWS, ["installment-purchases"]]);
  });

  it("marks the month-scoped summary and list the dashboard reads as stale", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "tx-1" });

    const { result, queryClient, wasInvalidated } = renderMutationHook(() =>
      useUpdateTransaction(),
    );
    // The keys the dashboard actually holds are filter-scoped; the mutation
    // invalidates by prefix, so those entries must be caught too.
    queryClient.setQueryData(["summary", "2026-06"], { totalExpenses: 100 });
    queryClient.setQueryData(["summary", "trend", 6], []);
    queryClient.setQueryData(["transactions", { month: "2026-06" }], []);
    queryClient.setQueryData(["credit-card-statements", "2026-06"], []);
    queryClient.setQueryData(["categories"], []);

    result.current.mutate({ id: "tx-1", data: { amount: 250 } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(wasInvalidated(["summary", "2026-06"])).toBe(true);
    // A card's statement and used limit are sums of its transactions.
    expect(wasInvalidated(["credit-card-statements", "2026-06"])).toBe(true);
    expect(wasInvalidated(["summary", "trend", 6])).toBe(true);
    expect(wasInvalidated(["transactions", { month: "2026-06" }])).toBe(true);
    expect(wasInvalidated(["categories"])).toBe(false);
  });

  it("leaves the cache alone when the update fails", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockRejectedValue(new Error("Boom"));

    const { result, queryClient, invalidatedKeys, wasInvalidated } = renderMutationHook(() =>
      useUpdateTransaction(),
    );
    queryClient.setQueryData(["summary", "2026-06"], { totalExpenses: 100 });

    result.current.mutate({ id: "tx-1", data: { amount: 250 } });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(invalidatedKeys()).toEqual([]);
    expect(wasInvalidated(["summary", "2026-06"])).toBe(false);
  });
});
