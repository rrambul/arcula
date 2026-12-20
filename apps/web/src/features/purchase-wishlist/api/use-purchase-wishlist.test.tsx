import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import {
  usePurchaseWishlist,
  useCreateWishlistItem,
  useUpdateWishlistItem,
  useDeleteWishlistItem,
  useMoveWishlistItemMonth,
  useReorderWishlist,
  useScheduleWishlistItem,
} from "./use-purchase-wishlist";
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

describe("usePurchaseWishlist", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches wishlist items successfully", async () => {
    const mockItems = [
      { id: "1", title: "Laptop", price: 5000, purchased: false },
      { id: "2", title: "Camera", price: 3000, purchased: true },
    ];

    vi.spyOn(apiClientModule.apiClient, "get").mockResolvedValue(mockItems);

    const { result } = renderHook(() => usePurchaseWishlist(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(mockItems);
    expect(apiClientModule.apiClient.get).toHaveBeenCalledWith("/purchase-wishlist");
  });

  it("handles fetch error", async () => {
    vi.spyOn(apiClientModule.apiClient, "get").mockRejectedValue(new Error("Failed"));

    const { result } = renderHook(() => usePurchaseWishlist(), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.error?.message).toBe("Failed");
  });
});

describe("useCreateWishlistItem", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates wishlist item successfully", async () => {
    const newItem = { id: "3", title: "Monitor" };
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue(newItem);

    const { result } = renderHook(() => useCreateWishlistItem(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({
      title: "Monitor",
      price: 2500,
      plannedDate: new Date("2026-09-01"),
    } as any);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith(
      "/purchase-wishlist",
      expect.objectContaining({ title: "Monitor" }),
    );
  });
});

describe("useUpdateWishlistItem", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates wishlist item successfully", async () => {
    const updated = { id: "item-1", title: "Updated Laptop" };
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue(updated);

    const { result } = renderHook(() => useUpdateWishlistItem(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate({
      id: "item-1",
      data: { title: "Updated Laptop" },
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith(
      "/purchase-wishlist/item-1",
      expect.objectContaining({ title: "Updated Laptop" }),
    );
  });

  it("refreshes the wishlist, the purchase lists (a list shows its entry's month) and the fit's allowance", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "item-1" });
    const { result, invalidatedKeys } = renderMutationHook(() => useUpdateWishlistItem());
    result.current.mutate({ id: "item-1", data: { plannedDate: new Date("2026-09-01") } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidatedKeys()).toEqual([
      ["purchase-wishlist"],
      ["purchase-lists"],
      ["allowance-months"],
      ["allowance"],
    ]);
  });

  it("refreshes the commitments too when it unlinks the item's transaction", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "item-1" });
    const { result, invalidatedKeys } = renderMutationHook(() => useUpdateWishlistItem());
    result.current.mutate({ id: "item-1", data: { transactionId: null } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidatedKeys()).toContainEqual(["income-commitment"]);
    expect(invalidatedKeys()).toContainEqual(["allowance-months"]);
  });
});

describe("useDeleteWishlistItem", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deletes wishlist item successfully", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);

    const { result } = renderHook(() => useDeleteWishlistItem(), {
      wrapper: createQueryWrapper(),
    });

    result.current.mutate("item-123");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.delete).toHaveBeenCalledWith("/purchase-wishlist/item-123");
  });

  it("refreshes the purchase lists too (deleting a list's entry un-plans the list) and the allowance", async () => {
    vi.spyOn(apiClientModule.apiClient, "delete").mockResolvedValue(undefined);
    const { result, invalidatedKeys } = renderMutationHook(() => useDeleteWishlistItem());
    result.current.mutate("item-123");
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidatedKeys()).toEqual([
      ["purchase-wishlist"],
      ["purchase-lists"],
      ["allowance-months"],
      ["allowance"],
    ]);
  });
});

describe("useReorderWishlist", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reorders wishlist items successfully", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue(undefined);

    const { result } = renderHook(() => useReorderWishlist(), {
      wrapper: createQueryWrapper(),
    });

    const orderedIds = ["item-3", "item-1", "item-2"];
    result.current.mutate(orderedIds);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith("/purchase-wishlist/reorder", {
      orderedIds,
    });
  });

  const cachedItems = [
    { id: "item-1", title: "A", position: 0 },
    { id: "item-2", title: "B", position: 1 },
    { id: "item-3", title: "C", position: 2 },
  ];

  function createSeededWrapper() {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    queryClient.setQueryData(["purchase-wishlist"], cachedItems);
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    return { queryClient, wrapper };
  }

  it("optimistically applies the new positions to the cache", async () => {
    let resolvePatch: (value: unknown) => void = () => {};
    vi.spyOn(apiClientModule.apiClient, "patch").mockReturnValue(
      new Promise((resolve) => {
        resolvePatch = resolve;
      }),
    );
    const { queryClient, wrapper } = createSeededWrapper();

    const { result } = renderHook(() => useReorderWishlist(), { wrapper });
    result.current.mutate(["item-3", "item-1", "item-2"]);

    await waitFor(() => {
      const items = queryClient.getQueryData<typeof cachedItems>(["purchase-wishlist"])!;
      expect(items.map((i) => ({ id: i.id, position: i.position }))).toEqual([
        { id: "item-1", position: 1 },
        { id: "item-2", position: 2 },
        { id: "item-3", position: 0 },
      ]);
    });

    resolvePatch(undefined);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });

  it("serializes concurrent reorders and refetches only after the last settles", async () => {
    const resolvers: Array<(value: unknown) => void> = [];
    const patchCalls: string[][] = [];
    vi.spyOn(apiClientModule.apiClient, "patch").mockImplementation((_url, body) => {
      patchCalls.push((body as { orderedIds: string[] }).orderedIds);
      return new Promise((resolve) => {
        resolvers.push(resolve);
      });
    });
    const { queryClient, wrapper } = createSeededWrapper();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useReorderWishlist(), { wrapper });
    result.current.mutate(["item-2", "item-1", "item-3"]);
    result.current.mutate(["item-3", "item-2", "item-1"]);

    // The second request must not fire until the first settles.
    await waitFor(() => expect(patchCalls).toHaveLength(1));
    resolvers[0]!(undefined);
    await waitFor(() => expect(patchCalls).toHaveLength(2));
    expect(invalidateSpy).not.toHaveBeenCalled();

    resolvers[1]!(undefined);
    await waitFor(() => expect(invalidateSpy).toHaveBeenCalledTimes(1));
    expect(patchCalls).toEqual([
      ["item-2", "item-1", "item-3"],
      ["item-3", "item-2", "item-1"],
    ]);
  });

  it("rolls back cached positions when the reorder fails", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockRejectedValue(new Error("fail"));
    const { queryClient, wrapper } = createSeededWrapper();

    const { result } = renderHook(() => useReorderWishlist(), { wrapper });
    result.current.mutate(["item-3", "item-1", "item-2"]);

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(queryClient.getQueryData(["purchase-wishlist"])).toEqual(cachedItems);
  });
});

describe("useMoveWishlistItemMonth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const cachedItems = [
    { id: "item-1", title: "A", plannedDate: "2026-07-10", position: 0 },
    { id: "item-2", title: "B", plannedDate: "2026-07-20", position: 1 },
  ];

  function createSeededWrapper() {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    queryClient.setQueryData(["purchase-wishlist"], cachedItems);
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    return { queryClient, wrapper };
  }

  it("patches the item with the new planned date", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "item-1" });

    const { result } = renderHook(() => useMoveWishlistItemMonth(), {
      wrapper: createQueryWrapper(),
    });
    result.current.mutate({ id: "item-1", plannedDate: "2026-08-10" });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.patch).toHaveBeenCalledWith("/purchase-wishlist/item-1", {
      plannedDate: "2026-08-10",
    });
  });

  it("optimistically applies the new planned date to the cache", async () => {
    let resolvePatch: (value: unknown) => void = () => {};
    vi.spyOn(apiClientModule.apiClient, "patch").mockReturnValue(
      new Promise((resolve) => {
        resolvePatch = resolve;
      }),
    );
    const { queryClient, wrapper } = createSeededWrapper();

    const { result } = renderHook(() => useMoveWishlistItemMonth(), { wrapper });
    result.current.mutate({ id: "item-1", plannedDate: "2026-08-10" });

    await waitFor(() => {
      const items = queryClient.getQueryData<typeof cachedItems>(["purchase-wishlist"])!;
      expect(items.find((i) => i.id === "item-1")!.plannedDate).toEqual(new Date("2026-08-10"));
      expect(items.find((i) => i.id === "item-2")!.plannedDate).toBe("2026-07-20");
    });

    resolvePatch({ id: "item-1" });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });

  it("invalidates the wishlist, the purchase lists and the allowance when a single move settles", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockResolvedValue({ id: "item-1" });
    const { queryClient, wrapper } = createSeededWrapper();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useMoveWishlistItemMonth(), { wrapper });
    result.current.mutate({ id: "item-1", plannedDate: "2026-08-10" });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    await waitFor(() => expect(invalidateSpy).toHaveBeenCalledTimes(4));
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["purchase-lists"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["allowance-months"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["allowance"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["purchase-wishlist"] });
  });

  it("refetches only after the last of a coordinated move + reorder settles", async () => {
    // A cross-month drag fires a move AND a reorder; they share a mutation key
    // and scope, so the first to settle must NOT invalidate (its refetch would
    // clobber the second's optimistic state).
    const resolvers: Array<(value: unknown) => void> = [];
    const patchUrls: string[] = [];
    vi.spyOn(apiClientModule.apiClient, "patch").mockImplementation((url) => {
      patchUrls.push(url);
      return new Promise((resolve) => {
        resolvers.push(resolve);
      });
    });
    const { queryClient, wrapper } = createSeededWrapper();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(
      () => ({ move: useMoveWishlistItemMonth(), reorder: useReorderWishlist() }),
      { wrapper },
    );
    result.current.move.mutate({ id: "item-1", plannedDate: "2026-08-10" });
    result.current.reorder.mutate(["item-2", "item-1"]);

    // The shared scope serializes them: the reorder waits for the move.
    await waitFor(() => expect(patchUrls).toHaveLength(1));
    expect(patchUrls[0]).toBe("/purchase-wishlist/item-1");

    resolvers[0]!(undefined);
    await waitFor(() => expect(result.current.move.isSuccess).toBe(true));
    // The move settled while the reorder is still mutating → no wishlist
    // invalidation yet; only the purchase lists and the allowance (outside the
    // optimistic state).
    expect(invalidateSpy.mock.calls.map((c) => c[0]?.queryKey)).toEqual([
      ["purchase-lists"],
      ["allowance-months"],
      ["allowance"],
    ]);

    await waitFor(() => expect(patchUrls).toHaveLength(2));
    expect(patchUrls[1]).toBe("/purchase-wishlist/reorder");
    resolvers[1]!(undefined);
    await waitFor(() => expect(invalidateSpy).toHaveBeenCalledTimes(4));
    expect(invalidateSpy).toHaveBeenLastCalledWith({ queryKey: ["purchase-wishlist"] });
  });

  it("rolls back the cached date when the move fails", async () => {
    vi.spyOn(apiClientModule.apiClient, "patch").mockRejectedValue(new Error("fail"));
    const { queryClient, wrapper } = createSeededWrapper();

    const { result } = renderHook(() => useMoveWishlistItemMonth(), { wrapper });
    result.current.mutate({ id: "item-1", plannedDate: "2026-08-10" });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(queryClient.getQueryData(["purchase-wishlist"])).toEqual(cachedItems);
  });
});

describe("useScheduleWishlistItem", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("posts to the schedule endpoint (create mode)", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue({
      id: "w-1",
      transactionId: "tx-1",
    });

    const { result } = renderHook(() => useScheduleWishlistItem(), {
      wrapper: createQueryWrapper(),
    });
    result.current.mutate({ id: "w-1", data: { categoryId: "cat-1" } });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith("/purchase-wishlist/w-1/schedule", {
      categoryId: "cat-1",
    });
  });

  it("posts to the schedule endpoint (link mode)", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue({
      id: "w-1",
      transactionId: "tx-9",
    });

    const { result } = renderHook(() => useScheduleWishlistItem(), {
      wrapper: createQueryWrapper(),
    });
    result.current.mutate({ id: "w-1", data: { transactionId: "tx-9" } });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClientModule.apiClient.post).toHaveBeenCalledWith("/purchase-wishlist/w-1/schedule", {
      transactionId: "tx-9",
    });
  });

  it("refreshes the allowance and the commitments: the month gains a planned expense", async () => {
    vi.spyOn(apiClientModule.apiClient, "post").mockResolvedValue({ id: "w-1" });
    const { result, invalidatedKeys } = renderMutationHook(() => useScheduleWishlistItem());
    result.current.mutate({ id: "w-1", data: { categoryId: "cat-1" } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidatedKeys()).toEqual([
      ["purchase-wishlist"],
      ["transactions"],
      ["summary"],
      ["allowance-months"],
      ["allowance"],
      ["income-commitment"],
    ]);
  });
});
