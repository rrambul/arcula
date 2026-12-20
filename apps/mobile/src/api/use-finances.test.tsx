import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { InvestmentType, TransactionStatus, TransactionType } from "@arcula/shared-types";

import {
  createQueryWrapper,
  makeMonthlySummary,
  makeProfile,
  makeTransaction,
} from "../test-utils";

vi.mock("../lib/api", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
import { apiClient } from "../lib/api";
import {
  useAddFundContribution,
  useAddInvestmentContribution,
  useCategories,
  useCreateFund,
  useCategoryForEdit,
  useCreditCardForEdit,
  useCreditCards,
  useCreateInvestment,
  useCreateTransaction,
  useDeleteTransaction,
  useFundForEdit,
  useFunds,
  useInstallmentPurchaseForEdit,
  useInvestmentForEdit,
  useInvestmentSummary,
  useInvestments,
  useMarkTransactionsPaid,
  useMonthlySummary,
  useProfile,
  useTransactionForEdit,
  useTransactions,
  useUpdateTransaction,
  useWishlistItemForEdit,
} from "./use-finances";

const mockApi = vi.mocked(apiClient);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("query hooks", () => {
  it("useProfile fetches the current profile", async () => {
    const profile = makeProfile();
    mockApi.get.mockResolvedValue(profile);
    const { result } = renderHook(() => useProfile(), { wrapper: createQueryWrapper().wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockApi.get).toHaveBeenCalledWith("/profile");
    expect(result.current.data).toEqual(profile);
  });

  it("useTransactions queries the selected month", async () => {
    mockApi.get.mockResolvedValue([makeTransaction()]);
    const { result } = renderHook(() => useTransactions("2026-06"), {
      wrapper: createQueryWrapper().wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockApi.get).toHaveBeenCalledWith("/transactions?month=2026-06");
  });

  it("useTransactionForEdit fetches the row's month and picks the row", async () => {
    mockApi.get.mockResolvedValue([
      makeTransaction({ id: "t0", title: "Other" }),
      makeTransaction({ id: "t1", title: "Rent" }),
    ]);
    const { result } = renderHook(() => useTransactionForEdit("t1", "2026-06"), {
      wrapper: createQueryWrapper().wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockApi.get).toHaveBeenCalledWith("/transactions?month=2026-06");
    expect(result.current.data?.title).toBe("Rent");
  });

  it("useTransactionForEdit returns null when the month has no such row", async () => {
    mockApi.get.mockResolvedValue([makeTransaction({ id: "t0" })]);
    const { result } = renderHook(() => useTransactionForEdit("t1", "2026-06"), {
      wrapper: createQueryWrapper().wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it("useTransactionForEdit stays idle without an id or month", () => {
    const { result } = renderHook(() => useTransactionForEdit(undefined, undefined), {
      wrapper: createQueryWrapper().wrapper,
    });
    expect(result.current.fetchStatus).toBe("idle");
    expect(mockApi.get).not.toHaveBeenCalled();
  });

  describe.each([
    ["useCategoryForEdit", useCategoryForEdit, "/categories"],
    ["useInvestmentForEdit", useInvestmentForEdit, "/investments"],
    ["useFundForEdit", useFundForEdit, "/funds"],
    ["useCreditCardForEdit", useCreditCardForEdit, "/credit-cards"],
    ["useWishlistItemForEdit", useWishlistItemForEdit, "/purchase-wishlist"],
    ["useInstallmentPurchaseForEdit", useInstallmentPurchaseForEdit, "/installment-purchases"],
  ] as const)("%s", (_name, useForEdit, path) => {
    it("fetches the list and picks the row", async () => {
      mockApi.get.mockResolvedValue([{ id: "r0" }, { id: "r1" }]);
      const { result } = renderHook(() => useForEdit("r1"), {
        wrapper: createQueryWrapper().wrapper,
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockApi.get).toHaveBeenCalledWith(path);
      expect(result.current.data).toEqual({ id: "r1" });
    });

    it("returns null when the list has no such row", async () => {
      mockApi.get.mockResolvedValue([{ id: "r0" }]);
      const { result } = renderHook(() => useForEdit("r1"), {
        wrapper: createQueryWrapper().wrapper,
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toBeNull();
    });

    it("stays idle without an id", () => {
      const { result } = renderHook(() => useForEdit(undefined), {
        wrapper: createQueryWrapper().wrapper,
      });
      expect(result.current.fetchStatus).toBe("idle");
      expect(mockApi.get).not.toHaveBeenCalled();
    });
  });

  it("useMonthlySummary queries the selected month", async () => {
    mockApi.get.mockResolvedValue(makeMonthlySummary());
    const { result } = renderHook(() => useMonthlySummary("2026-06"), {
      wrapper: createQueryWrapper().wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockApi.get).toHaveBeenCalledWith("/summary?month=2026-06");
  });

  it("useCategories fetches categories", async () => {
    mockApi.get.mockResolvedValue([]);
    const { result } = renderHook(() => useCategories(), { wrapper: createQueryWrapper().wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockApi.get).toHaveBeenCalledWith("/categories");
  });

  it("useFunds fetches funds", async () => {
    mockApi.get.mockResolvedValue([]);
    const { result } = renderHook(() => useFunds(), { wrapper: createQueryWrapper().wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockApi.get).toHaveBeenCalledWith("/funds");
  });

  it("useInvestments fetches investments", async () => {
    mockApi.get.mockResolvedValue([]);
    const { result } = renderHook(() => useInvestments(), {
      wrapper: createQueryWrapper().wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockApi.get).toHaveBeenCalledWith("/investments");
  });

  it("useInvestmentSummary queries the selected month", async () => {
    mockApi.get.mockResolvedValue({});
    const { result } = renderHook(() => useInvestmentSummary("2026-06"), {
      wrapper: createQueryWrapper().wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockApi.get).toHaveBeenCalledWith("/investments/summary?month=2026-06");
  });

  it("useCreditCards fetches credit cards", async () => {
    mockApi.get.mockResolvedValue([]);
    const { result } = renderHook(() => useCreditCards(), {
      wrapper: createQueryWrapper().wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockApi.get).toHaveBeenCalledWith("/credit-cards");
  });
});

describe("mutation hooks", () => {
  it("useMarkTransactionsPaid sends a whole card bill in one request", async () => {
    mockApi.patch.mockResolvedValue({ updated: 56 });
    const { wrapper, queryClient } = createQueryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useMarkTransactionsPaid(), { wrapper });
    const items = Array.from({ length: 56 }, (_, i) => ({
      id: `tx-${i}`,
      status: TransactionStatus.PAID,
    }));

    await act(async () => {
      await result.current.mutateAsync(items);
    });

    expect(mockApi.patch).toHaveBeenCalledTimes(1);
    expect(mockApi.patch).toHaveBeenCalledWith("/transactions/status", { items });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["transactions"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["summary"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["installment-purchases"] });
  });

  const input = {
    title: "Lunch",
    amount: 30,
    categoryId: "cat-1",
    type: TransactionType.EXPENSE,
    status: TransactionStatus.PAID,
    date: "2026-06-10T00:00:00.000Z",
  };

  it("useCreateTransaction posts and invalidates transactions + summary", async () => {
    mockApi.post.mockResolvedValue(makeTransaction());
    const { wrapper, queryClient } = createQueryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useCreateTransaction(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync(input);
    });

    expect(mockApi.post).toHaveBeenCalledWith("/transactions", input);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["transactions"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["summary"] });
  });

  it("useUpdateTransaction patches by id and invalidates transactions, summary, and installments", async () => {
    mockApi.patch.mockResolvedValue(makeTransaction());
    const { wrapper, queryClient } = createQueryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useUpdateTransaction(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ id: "tx-1", input: { title: "Updated" } });
    });

    expect(mockApi.patch).toHaveBeenCalledWith("/transactions/tx-1", { title: "Updated" });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["transactions"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["summary"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["installment-purchases"] });
  });

  it("useDeleteTransaction deletes by id and invalidates", async () => {
    mockApi.delete.mockResolvedValue(undefined);
    const { wrapper, queryClient } = createQueryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useDeleteTransaction(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync("tx-9");
    });

    expect(mockApi.delete).toHaveBeenCalledWith("/transactions/tx-9");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["transactions"] });
  });

  it("useCreateFund posts and invalidates funds + summary", async () => {
    mockApi.post.mockResolvedValue({});
    const { wrapper, queryClient } = createQueryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useCreateFund(), { wrapper });

    const fundInput = {
      name: "Trip",
      amount: 100,
      targetAmount: 2000,
      date: "2026-06-10T00:00:00.000Z",
    };
    await act(async () => {
      await result.current.mutateAsync(fundInput);
    });

    expect(mockApi.post).toHaveBeenCalledWith("/funds", fundInput);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["funds"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["summary"] });
  });

  it("useAddFundContribution posts to the fund's contributions", async () => {
    mockApi.post.mockResolvedValue({});
    const { wrapper, queryClient } = createQueryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useAddFundContribution(), { wrapper });

    const contribution = {
      amount: 250,
      isPlanned: false,
      description: null,
      date: "2026-06-10T00:00:00.000Z",
    };
    await act(async () => {
      await result.current.mutateAsync({ fundId: "fund-7", input: contribution });
    });

    expect(mockApi.post).toHaveBeenCalledWith("/funds/fund-7/contributions", contribution);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["funds"] });
  });

  it("useCreateInvestment posts and invalidates investments + summary", async () => {
    mockApi.post.mockResolvedValue({});
    const { wrapper, queryClient } = createQueryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useCreateInvestment(), { wrapper });

    const investment = {
      name: "Selic",
      type: InvestmentType.TREASURY,
      amount: 1000,
      isPlanned: false,
      date: "2026-06-10T00:00:00.000Z",
    };
    await act(async () => {
      await result.current.mutateAsync(investment);
    });

    expect(mockApi.post).toHaveBeenCalledWith("/investments", investment);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["investments"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["summary"] });
  });

  it("useAddInvestmentContribution posts to the investment's contributions", async () => {
    mockApi.post.mockResolvedValue({});
    const { wrapper, queryClient } = createQueryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useAddInvestmentContribution(), { wrapper });

    const contribution = {
      amount: 500,
      isPlanned: false,
      notes: null,
      date: "2026-06-10T00:00:00.000Z",
    };
    await act(async () => {
      await result.current.mutateAsync({ investmentId: "inv-3", input: contribution });
    });

    expect(mockApi.post).toHaveBeenCalledWith("/investments/inv-3/contributions", contribution);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["investments"] });
  });
});
