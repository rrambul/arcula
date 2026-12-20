import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { MovementType, TransactionType } from "@arcula/shared-types";

import { createQueryWrapper } from "../test-utils";

vi.mock("../lib/api", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
import { apiClient } from "../lib/api";
import {
  useAssignBudgetFunds,
  useAssignBudgetInvestments,
  useDeleteMovement,
  useDeleteRecurringGroup,
  useReorderWishlist,
  useScanReceipt,
  useSuggestCategory,
  useUpdateMovement,
} from "./use-finances";

const mockApi = vi.mocked(apiClient);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("new mutation hooks", () => {
  it("useDeleteRecurringGroup deletes the recurring group and invalidates transactions + summary", async () => {
    mockApi.delete.mockResolvedValue(undefined);
    const { wrapper, queryClient } = createQueryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useDeleteRecurringGroup(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync("group-1");
    });

    expect(mockApi.delete).toHaveBeenCalledWith("/transactions/recurring/group-1");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["transactions"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["summary"] });
  });

  it("useSuggestCategory posts the title/type to the categorize endpoint", async () => {
    const suggestion = { categoryId: "cat-1", categoryName: "Food", confidence: 0.9 };
    mockApi.post.mockResolvedValue(suggestion);
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useSuggestCategory(), { wrapper });

    const args = { title: "Lunch", description: "burger", type: TransactionType.EXPENSE };
    let returned: unknown;
    await act(async () => {
      returned = await result.current.mutateAsync(args);
    });

    expect(mockApi.post).toHaveBeenCalledWith("/categorize", args);
    expect(returned).toEqual(suggestion);
  });

  it("useScanReceipt posts the base64 image to the receipts scan endpoint", async () => {
    const extraction = {
      merchant: "Padaria",
      amount: 12.5,
      date: "2026-06-10",
      suggestedCategoryId: "cat-2",
      suggestedCategoryName: "Groceries",
    };
    mockApi.post.mockResolvedValue(extraction);
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useScanReceipt(), { wrapper });

    const args = { image: "base64data", mediaType: "image/jpeg" as const };
    let returned: unknown;
    await act(async () => {
      returned = await result.current.mutateAsync(args);
    });

    expect(mockApi.post).toHaveBeenCalledWith("/receipts/scan", args);
    expect(returned).toEqual(extraction);
  });

  it("useReorderWishlist patches the ordered ids and invalidates the wishlist", async () => {
    mockApi.patch.mockResolvedValue({ success: true });
    const { wrapper, queryClient } = createQueryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useReorderWishlist(), { wrapper });

    const orderedIds = ["w-3", "w-1", "w-2"];
    await act(async () => {
      await result.current.mutateAsync(orderedIds);
    });

    expect(mockApi.patch).toHaveBeenCalledWith("/purchase-wishlist/reorder", { orderedIds });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["purchase-wishlist"] });
  });

  it("useAssignBudgetInvestments patches the group's investments and invalidates", async () => {
    mockApi.patch.mockResolvedValue({});
    const { wrapper, queryClient } = createQueryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useAssignBudgetInvestments(), { wrapper });

    const investmentIds = ["inv-1", "inv-2"];
    await act(async () => {
      await result.current.mutateAsync({ id: "bg-1", investmentIds });
    });

    expect(mockApi.patch).toHaveBeenCalledWith("/budget-groups/bg-1/investments", {
      investmentIds,
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["budget-groups"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["investments"] });
  });

  it("useAssignBudgetFunds patches the group's funds and invalidates", async () => {
    mockApi.patch.mockResolvedValue({});
    const { wrapper, queryClient } = createQueryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useAssignBudgetFunds(), { wrapper });

    const fundIds = ["fund-1", "fund-2"];
    await act(async () => {
      await result.current.mutateAsync({ id: "bg-2", fundIds });
    });

    expect(mockApi.patch).toHaveBeenCalledWith("/budget-groups/bg-2/funds", { fundIds });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["budget-groups"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["funds"] });
  });

  it("useUpdateMovement patches the movement by investment + movement id", async () => {
    mockApi.patch.mockResolvedValue({});
    const { wrapper, queryClient } = createQueryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useUpdateMovement(), { wrapper });

    const movementInput = { type: MovementType.APORTE, amount: 500 };
    await act(async () => {
      await result.current.mutateAsync({
        investmentId: "inv-3",
        movementId: "mv-7",
        input: movementInput,
      });
    });

    expect(mockApi.patch).toHaveBeenCalledWith("/investments/inv-3/movements/mv-7", movementInput);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["investments"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["summary"] });
  });

  it("useDeleteMovement deletes the movement by investment + movement id", async () => {
    mockApi.delete.mockResolvedValue(undefined);
    const { wrapper, queryClient } = createQueryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useDeleteMovement(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ investmentId: "inv-4", movementId: "mv-9" });
    });

    expect(mockApi.delete).toHaveBeenCalledWith("/investments/inv-4/movements/mv-9");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["investments"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["summary"] });
  });
});
