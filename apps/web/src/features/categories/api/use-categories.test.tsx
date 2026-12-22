import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { Category } from "@arcula/shared-types";
import { CategoryType } from "@arcula/shared-types";
import {
  useCategories,
  useCreateCategory,
  useSeedCategories,
  useUpdateCategory,
  useDeleteCategory,
  useCategoryUsage,
  useApplyCategoryLanguage,
} from "./use-categories";
import { useLocale } from "next-intl";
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

describe("useCategories", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches categories successfully", async () => {
    const mockCategories: Category[] = [
      {
        id: "1",
        userId: "user-1",
        budgetGroupId: null,
        name: "Food",
        type: CategoryType.EXPENSE,
        icon: "🍕",
        color: "#FF6B6B",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: "2",
        userId: "user-1",
        budgetGroupId: null,
        name: "Salary",
        type: CategoryType.RECEIVABLE,
        icon: "💰",
        color: "#51CF66",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(mockCategories);

    const { result } = renderHook(() => useCategories(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(mockCategories);
    // In the language the app is read in, so the API names its categories in it.
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/categories?locale=en");
  });

  it("asks for the categories in the current UI language", async () => {
    vi.mocked(useLocale).mockReturnValue("pt-BR");
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue([]);
    const { result } = renderHook(() => useCategories(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/categories?locale=pt-BR");
    vi.mocked(useLocale).mockReturnValue("en");
  });

  it("handles fetch error", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockRejectedValue(
      new Error("Failed to fetch categories"),
    );

    const { result } = renderHook(() => useCategories(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.error?.message).toBe("Failed to fetch categories");
  });
});

describe("useCreateCategory", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates category successfully", async () => {
    const newCategory: Category = {
      id: "3",
      userId: "user-1",
      budgetGroupId: null,
      name: "Transport",
      type: CategoryType.EXPENSE,
      icon: "🚗",
      color: "#339AF0",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue(newCategory);

    const { result } = renderHook(() => useCreateCategory(), {
      wrapper: createQueryWrapper(),
    });

    const input = {
      name: "Transport",
      type: CategoryType.EXPENSE,
      icon: "🚗",
      color: "#339AF0",
    };

    result.current.mutate(input);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(newCategory);
    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith("/categories", input);
  });

  it("handles create error", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockRejectedValue(
      new Error("Category name already exists"),
    );

    const { result } = renderHook(() => useCreateCategory(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({
      name: "Food",
      type: CategoryType.EXPENSE,
      icon: "🍕",
      color: "#FF6B6B",
    });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.error?.message).toBe("Category name already exists");
  });
});

describe("useUpdateCategory", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates category successfully", async () => {
    const updated: Category = {
      id: "1",
      userId: "user-1",
      budgetGroupId: null,
      name: "Updated",
      type: CategoryType.EXPENSE,
      icon: "🍕",
      color: "#FF6B6B",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue(updated);

    const { result } = renderHook(() => useUpdateCategory(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({ id: "1", data: { name: "Updated" } });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith("/categories/1", {
      name: "Updated",
    });
  });
});

describe("useCategoryUsage", () => {
  it("keys each category's transaction count by id", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue([
      { categoryId: "cat-1", transactionCount: 23 },
    ]);

    const { result } = renderHook(() => useCategoryUsage(), { wrapper: createQueryWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/categories/usage");
    expect(result.current.data?.get("cat-1")).toBe(23);
    expect(result.current.data?.get("cat-2")).toBeUndefined();
  });
});

describe("useDeleteCategory", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deletes category successfully", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);

    const { result } = renderHook(() => useDeleteCategory(), {
      wrapper: createQueryWrapper(),
    });

    const categoryId = "category-123";
    result.current.mutate({ id: categoryId });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.delete).toHaveBeenCalledWith(`/categories/${categoryId}`);
  });

  it("moves the transactions to another category when asked", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);

    const { result } = renderHook(() => useDeleteCategory(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({ id: "cat-1", moveTo: "cat-2" });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.delete).toHaveBeenCalledWith("/categories/cat-1?moveTo=cat-2");
  });

  it("handles delete error", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockRejectedValue(
      new Error("Cannot delete category with existing transactions"),
    );

    const { result } = renderHook(() => useDeleteCategory(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({ id: "category-123" });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.error?.message).toBe("Cannot delete category with existing transactions");
  });
});

describe("category cache invalidation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("refreshes the category list after a create", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue({ id: "cat-9" });

    const { result, invalidatedKeys } = renderMutationHook(() => useCreateCategory());
    result.current.mutate({ name: "Transport", type: CategoryType.EXPENSE });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidatedKeys()).toEqual([["categories"]]);
  });

  it("refreshes the category list after an update", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "cat-1" });

    const { result, invalidatedKeys } = renderMutationHook(() => useUpdateCategory());
    result.current.mutate({ id: "cat-1", data: { name: "Renamed" } });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    // A category that became income leaves its budget, so budgets and the summary re-read too.
    expect(invalidatedKeys()).toEqual([["categories"], ["budget-groups"], ["summary"]]);
  });

  it("refreshes the category list after a delete", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);

    const { result, invalidatedKeys } = renderMutationHook(() => useDeleteCategory());
    result.current.mutate({ id: "cat-1" });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidatedKeys()).toEqual([["categories"], ["budget-groups"]]);
  });

  it("also refreshes transactions and the summary after moving them", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);

    const { result, invalidatedKeys } = renderMutationHook(() => useDeleteCategory());
    result.current.mutate({ id: "cat-1", moveTo: "cat-2" });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidatedKeys()).toEqual([
      ["categories"],
      ["budget-groups"],
      ["transactions"],
      ["summary"],
    ]);
  });

  it("marks the cached category list stale so every picker re-reads it", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue({ id: "cat-9" });

    const { result, queryClient, wasInvalidated } = renderMutationHook(() => useCreateCategory());
    queryClient.setQueryData(["categories"], [{ id: "cat-1", name: "Food" }]);

    result.current.mutate({ name: "Transport", type: CategoryType.EXPENSE });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(wasInvalidated(["categories"])).toBe(true);
  });

  it("leaves the cached list alone when the create is rejected", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockRejectedValue(new Error("Duplicate"));

    const { result, queryClient, invalidatedKeys, wasInvalidated } = renderMutationHook(() =>
      useCreateCategory(),
    );
    queryClient.setQueryData(["categories"], [{ id: "cat-1", name: "Food" }]);

    result.current.mutate({ name: "Food", type: CategoryType.EXPENSE });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(invalidatedKeys()).toEqual([]);
    expect(wasInvalidated(["categories"])).toBe(false);
  });
});

describe("useSeedCategories", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const food = { name: "Food", type: CategoryType.EXPENSE, icon: "🍔", color: "#000000" };
  const salary = { name: "Salary", type: CategoryType.RECEIVABLE, icon: "💰", color: "#111111" };

  it("only creates the categories that do not exist yet, so trying again adds no duplicates", async () => {
    // A first try already created "Food" before it failed.
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue([{ ...food, id: "1" }]);
    const post = vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue({});

    const { result } = renderHook(() => useSeedCategories(), { wrapper: createQueryWrapper() });
    await result.current.mutateAsync([food, salary]);

    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith("/categories", salary);
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/categories?locale=en");
  });

  it("fails as one action when any category fails", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue([]);
    vi.spyOn(apiClientModule.apiClient, "post").mockRejectedValue(new Error("offline"));
    const onError = vi.fn();

    const { result } = renderHook(() => useSeedCategories(), { wrapper: createQueryWrapper() });
    result.current.mutate([food, salary], { onError });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(onError).toHaveBeenCalledTimes(1);
  });
});

describe("useApplyCategoryLanguage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("has the categories renamed into the new language, then refetches everything", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue([]);
    const { result, queryClient, wasInvalidated } = renderMutationHook(() =>
      useApplyCategoryLanguage(),
    );
    queryClient.setQueryData(["summary", "2026-12"], {});
    queryClient.setQueryData(["transactions", { month: "2026-12" }], []);
    await result.current("pt-BR");
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/categories?locale=pt-BR");
    expect(wasInvalidated(["summary", "2026-12"])).toBe(true);
    expect(wasInvalidated(["transactions", { month: "2026-12" }])).toBe(true);
  });

  it("still refetches when the rename request fails", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockRejectedValue(new Error("offline"));
    const { result, queryClient, wasInvalidated } = renderMutationHook(() =>
      useApplyCategoryLanguage(),
    );
    queryClient.setQueryData(["categories"], []);
    await expect(result.current("en")).resolves.toBeUndefined();
    expect(wasInvalidated(["categories"])).toBe(true);
  });
});
