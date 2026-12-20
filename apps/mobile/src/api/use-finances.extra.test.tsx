import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import {
  BudgetGroupSource,
  CategoryType,
  FeedbackType,
  InvestmentType,
  MovementType,
} from "@arcula/shared-types";

import { createQueryWrapper } from "../test-utils";

vi.mock("../lib/api", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
import { apiClient } from "../lib/api";
import {
  useAddMovement,
  useAnomalies,
  useAssistantMemories,
  useChatThread,
  useChatThreads,
  useCreateAssistantMemory,
  useDeleteAssistantMemory,
  useDeleteChatThread,
  useAssignBudgetCategories,
  useBudgetGroups,
  useBudgetRecommendations,
  useCashflowForecast,
  useCreateBudgetGroup,
  useCreateCategory,
  useCreateCreditCard,
  useCreateInstallmentPurchase,
  useCreateWishlistItem,
  useDeleteAccount,
  useDeleteBudgetGroup,
  useDeleteCategory,
  useDeleteCreditCard,
  useDeleteFund,
  useDeleteInstallmentPurchase,
  useDeleteInvestment,
  useDeleteWishlistItem,
  useExportData,
  useHealthScore,
  useInsights,
  useInstallmentPurchases,
  usePurchaseWishlist,
  useSendChat,
  useSubmitFeedback,
  useUpdateBudgetGroup,
  useUpdateCategory,
  useUpdateCreditCard,
  useUpdateFund,
  useUpdateInvestment,
  useUpdateProfile,
  useUpdateWishlistItem,
} from "./use-finances";

const mockApi = vi.mocked(apiClient);

beforeEach(() => {
  vi.clearAllMocks();
});

/** Runs a mutation hook and returns the queryClient invalidate spy. */
async function runMutation<TArgs>(
  hook: () => { mutateAsync: (args: TArgs) => Promise<unknown> },
  args: TArgs,
) {
  const { wrapper, queryClient } = createQueryWrapper();
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const { result } = renderHook(hook, { wrapper });
  await act(async () => {
    await result.current.mutateAsync(args);
  });
  return invalidate;
}

describe("category hooks", () => {
  it("useCreateCategory posts and invalidates categories", async () => {
    mockApi.post.mockResolvedValue({});
    const input = { name: "Food", type: CategoryType.EXPENSE, color: "#10b981", icon: null };
    const invalidate = await runMutation(useCreateCategory, input);
    expect(mockApi.post).toHaveBeenCalledWith("/categories", input);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["categories"] });
  });

  it("useUpdateCategory patches by id", async () => {
    mockApi.patch.mockResolvedValue({});
    await runMutation(useUpdateCategory, { id: "c1", input: { name: "Groceries" } });
    expect(mockApi.patch).toHaveBeenCalledWith("/categories/c1", { name: "Groceries" });
  });

  it("useDeleteCategory deletes and invalidates dependents", async () => {
    mockApi.delete.mockResolvedValue(undefined);
    const invalidate = await runMutation(useDeleteCategory, "c1");
    expect(mockApi.delete).toHaveBeenCalledWith("/categories/c1");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["categories"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["transactions"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["summary"] });
  });
});

describe("credit card hooks", () => {
  const input = {
    name: "Nubank",
    brand: "Mastercard",
    creditLimit: 5000,
    closingDay: 10,
    dueDay: 17,
    color: "#8b5cf6",
  };

  it("useCreateCreditCard posts and invalidates", async () => {
    mockApi.post.mockResolvedValue({});
    const invalidate = await runMutation(useCreateCreditCard, input);
    expect(mockApi.post).toHaveBeenCalledWith("/credit-cards", input);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["credit-cards"] });
  });

  it("useUpdateCreditCard patches by id", async () => {
    mockApi.patch.mockResolvedValue({});
    await runMutation(useUpdateCreditCard, { id: "cc1", input: { name: "Inter" } });
    expect(mockApi.patch).toHaveBeenCalledWith("/credit-cards/cc1", { name: "Inter" });
  });

  it("useDeleteCreditCard deletes by id", async () => {
    mockApi.delete.mockResolvedValue(undefined);
    await runMutation(useDeleteCreditCard, "cc1");
    expect(mockApi.delete).toHaveBeenCalledWith("/credit-cards/cc1");
  });
});

describe("budget group hooks", () => {
  it("useBudgetGroups fetches groups", async () => {
    mockApi.get.mockResolvedValue([]);
    const { result } = renderHook(() => useBudgetGroups(), {
      wrapper: createQueryWrapper().wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockApi.get).toHaveBeenCalledWith("/budget-groups");
  });

  it("useCreateBudgetGroup posts and invalidates groups + summary", async () => {
    mockApi.post.mockResolvedValue({});
    const input = {
      name: "Essentials",
      monthlyTarget: 1000,
      sourceType: BudgetGroupSource.CATEGORIES,
    };
    const invalidate = await runMutation(useCreateBudgetGroup, input);
    expect(mockApi.post).toHaveBeenCalledWith("/budget-groups", input);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["budget-groups"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["summary"] });
  });

  it("useUpdateBudgetGroup patches by id", async () => {
    mockApi.patch.mockResolvedValue({});
    await runMutation(useUpdateBudgetGroup, { id: "b1", input: { monthlyTarget: 1500 } });
    expect(mockApi.patch).toHaveBeenCalledWith("/budget-groups/b1", { monthlyTarget: 1500 });
  });

  it("useDeleteBudgetGroup deletes by id", async () => {
    mockApi.delete.mockResolvedValue(undefined);
    await runMutation(useDeleteBudgetGroup, "b1");
    expect(mockApi.delete).toHaveBeenCalledWith("/budget-groups/b1");
  });

  it("useAssignBudgetCategories patches the categories sub-resource", async () => {
    mockApi.patch.mockResolvedValue({});
    const invalidate = await runMutation(useAssignBudgetCategories, {
      id: "b1",
      categoryIds: ["c1", "c2"],
    });
    expect(mockApi.patch).toHaveBeenCalledWith("/budget-groups/b1/categories", {
      categoryIds: ["c1", "c2"],
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["categories"] });
  });
});

describe("installment hooks", () => {
  it("useInstallmentPurchases fetches purchases", async () => {
    mockApi.get.mockResolvedValue([]);
    const { result } = renderHook(() => useInstallmentPurchases(), {
      wrapper: createQueryWrapper().wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockApi.get).toHaveBeenCalledWith("/installment-purchases");
  });

  it("useCreateInstallmentPurchase posts and invalidates dependents", async () => {
    mockApi.post.mockResolvedValue({});
    const input = {
      title: "iPhone",
      totalAmount: 6000,
      numInstallments: 12,
      categoryId: "c1",
      firstInstallmentDate: "2026-06-10T00:00:00.000Z",
    };
    const invalidate = await runMutation(useCreateInstallmentPurchase, input);
    expect(mockApi.post).toHaveBeenCalledWith("/installment-purchases", input);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["installment-purchases"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["transactions"] });
  });

  it("useDeleteInstallmentPurchase deletes by id", async () => {
    mockApi.delete.mockResolvedValue(undefined);
    await runMutation(useDeleteInstallmentPurchase, "i1");
    expect(mockApi.delete).toHaveBeenCalledWith("/installment-purchases/i1");
  });
});

describe("wishlist hooks", () => {
  it("usePurchaseWishlist fetches items", async () => {
    mockApi.get.mockResolvedValue([]);
    const { result } = renderHook(() => usePurchaseWishlist(), {
      wrapper: createQueryWrapper().wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockApi.get).toHaveBeenCalledWith("/purchase-wishlist");
  });

  it("useCreateWishlistItem posts and invalidates", async () => {
    mockApi.post.mockResolvedValue({});
    const input = {
      title: "Laptop",
      price: 4500,
      category: "LONG_TERM" as const,
      tier: "ESSENTIAL" as const,
      plannedDate: "2026-12-01T00:00:00.000Z",
    };
    const invalidate = await runMutation(useCreateWishlistItem, input);
    expect(mockApi.post).toHaveBeenCalledWith("/purchase-wishlist", input);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["purchase-wishlist"] });
  });

  it("useUpdateWishlistItem patches by id (e.g. toggle purchased)", async () => {
    mockApi.patch.mockResolvedValue({});
    await runMutation(useUpdateWishlistItem, { id: "w1", input: { purchased: true } });
    expect(mockApi.patch).toHaveBeenCalledWith("/purchase-wishlist/w1", { purchased: true });
  });

  it("useDeleteWishlistItem deletes by id", async () => {
    mockApi.delete.mockResolvedValue(undefined);
    await runMutation(useDeleteWishlistItem, "w1");
    expect(mockApi.delete).toHaveBeenCalledWith("/purchase-wishlist/w1");
  });
});

describe("fund edit/delete hooks", () => {
  it("useUpdateFund patches and invalidates funds + summary", async () => {
    mockApi.patch.mockResolvedValue({});
    const invalidate = await runMutation(useUpdateFund, { id: "f1", input: { name: "Trip" } });
    expect(mockApi.patch).toHaveBeenCalledWith("/funds/f1", { name: "Trip" });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["funds"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["summary"] });
  });

  it("useDeleteFund deletes by id", async () => {
    mockApi.delete.mockResolvedValue(undefined);
    await runMutation(useDeleteFund, "f1");
    expect(mockApi.delete).toHaveBeenCalledWith("/funds/f1");
  });
});

describe("investment edit/delete/movement hooks", () => {
  it("useUpdateInvestment patches and invalidates investments + summary", async () => {
    mockApi.patch.mockResolvedValue({});
    const invalidate = await runMutation(useUpdateInvestment, {
      id: "inv1",
      input: { name: "Selic", type: InvestmentType.TREASURY },
    });
    expect(mockApi.patch).toHaveBeenCalledWith("/investments/inv1", {
      name: "Selic",
      type: InvestmentType.TREASURY,
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["investments"] });
  });

  it("useDeleteInvestment deletes by id", async () => {
    mockApi.delete.mockResolvedValue(undefined);
    await runMutation(useDeleteInvestment, "inv1");
    expect(mockApi.delete).toHaveBeenCalledWith("/investments/inv1");
  });

  it("useAddMovement posts a typed movement", async () => {
    mockApi.post.mockResolvedValue({});
    const input = {
      type: MovementType.APORTE,
      amount: 500,
      date: "2026-06-10T00:00:00.000Z",
      isPlanned: false,
    };
    await runMutation(useAddMovement, { investmentId: "inv1", input });
    expect(mockApi.post).toHaveBeenCalledWith("/investments/inv1/movements", input);
  });
});

describe("profile / feedback hooks", () => {
  it("useUpdateProfile patches and invalidates profile", async () => {
    mockApi.patch.mockResolvedValue({});
    const invalidate = await runMutation(useUpdateProfile, {
      displayName: "Renan",
      currency: "BRL",
    });
    expect(mockApi.patch).toHaveBeenCalledWith("/profile", {
      displayName: "Renan",
      currency: "BRL",
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["profile"] });
  });

  it("useExportData gets the export endpoint", async () => {
    mockApi.get.mockResolvedValue({});
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useExportData(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync();
    });
    expect(mockApi.get).toHaveBeenCalledWith("/profile/export");
  });

  it("useDeleteAccount deletes the profile", async () => {
    mockApi.delete.mockResolvedValue(undefined);
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useDeleteAccount(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync();
    });
    expect(mockApi.delete).toHaveBeenCalledWith("/profile");
  });

  it("useSubmitFeedback posts feedback", async () => {
    mockApi.post.mockResolvedValue({});
    const input = { type: FeedbackType.BUG, message: "broken", appVersion: "1.0.0" };
    await runMutation(useSubmitFeedback, input);
    expect(mockApi.post).toHaveBeenCalledWith("/feedback", input);
  });
});

describe("chat + AI hooks", () => {
  it("useSendChat posts the conversation with the locale", async () => {
    mockApi.post.mockResolvedValue({ answer: "ok", threadId: "t1", threadTitle: "hi" });
    const messages = [{ role: "user" as const, content: "hi" }];
    await runMutation(useSendChat, { messages });
    expect(mockApi.post).toHaveBeenCalledWith("/chat?locale=pt-BR", {
      messages,
      threadId: undefined,
    });
  });

  it("useSendChat carries the thread id when continuing a conversation", async () => {
    mockApi.post.mockResolvedValue({ answer: "ok", threadId: "t1", threadTitle: "hi" });
    const messages = [{ role: "user" as const, content: "and now?" }];
    await runMutation(useSendChat, { messages, threadId: "t1" });
    expect(mockApi.post).toHaveBeenCalledWith("/chat?locale=pt-BR", {
      messages,
      threadId: "t1",
    });
  });

  it.each([
    ["useInsights", useInsights, "/insights"],
    ["useHealthScore", useHealthScore, "/health-score"],
    ["useAnomalies", useAnomalies, "/anomalies"],
    ["useCashflowForecast", useCashflowForecast, "/cashflow-forecast"],
    ["useBudgetRecommendations", useBudgetRecommendations, "/budget-recommendations"],
  ] as const)("%s fetches on demand with month + locale", async (_name, hook, path) => {
    mockApi.get.mockResolvedValue({});
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => hook("2026-06"), { wrapper });
    // enabled:false — nothing fires until the screen calls refetch().
    expect(mockApi.get).not.toHaveBeenCalled();
    await act(async () => {
      await result.current.refetch();
    });
    expect(mockApi.get).toHaveBeenCalledWith(`${path}?month=2026-06&locale=pt-BR`);
  });
});

describe("chat threads + assistant memory", () => {
  it("useChatThreads fetches the saved conversations", async () => {
    mockApi.get.mockResolvedValue([]);
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useChatThreads(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockApi.get).toHaveBeenCalledWith("/chat/threads");
  });

  it("useChatThread stays idle until a thread is picked", () => {
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useChatThread(null), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
    expect(mockApi.get).not.toHaveBeenCalled();
  });

  it("useChatThread fetches the picked thread", async () => {
    mockApi.get.mockResolvedValue({ id: "t1", messages: [] });
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useChatThread("t1"), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockApi.get).toHaveBeenCalledWith("/chat/threads/t1");
  });

  it("useDeleteChatThread deletes and refreshes the history", async () => {
    mockApi.delete.mockResolvedValue(undefined);
    const invalidate = await runMutation(useDeleteChatThread, "t1");
    expect(mockApi.delete).toHaveBeenCalledWith("/chat/threads/t1");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["chat-threads"] });
  });

  it("useAssistantMemories fetches what the assistant remembers", async () => {
    mockApi.get.mockResolvedValue([]);
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useAssistantMemories(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockApi.get).toHaveBeenCalledWith("/chat/memories");
  });

  it("useCreateAssistantMemory posts a memory and refreshes the list", async () => {
    mockApi.post.mockResolvedValue({});
    const input = { kind: "GOAL" as const, content: "Saving for a trip to Japan" };
    const invalidate = await runMutation(useCreateAssistantMemory, input);
    expect(mockApi.post).toHaveBeenCalledWith("/chat/memories", input);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["assistant-memories"] });
  });

  it("useDeleteAssistantMemory forgets a memory", async () => {
    mockApi.delete.mockResolvedValue(undefined);
    const invalidate = await runMutation(useDeleteAssistantMemory, "mem-1");
    expect(mockApi.delete).toHaveBeenCalledWith("/chat/memories/mem-1");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["assistant-memories"] });
  });
});
