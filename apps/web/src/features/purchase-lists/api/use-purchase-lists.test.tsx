import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { PurchaseList } from "@arcula/shared-types";
import {
  useAddPurchaseListItem,
  useCreatePurchaseList,
  useDeletePurchaseList,
  useDeletePurchaseListItem,
  useMarkAllPurchaseListItemsBought,
  usePendingListItems,
  usePlanPurchaseList,
  usePurchaseList,
  usePurchaseLists,
  usePurchaseListsSaving,
  useReorderPurchaseListItems,
  useUpdatePurchaseList,
  useUpdatePurchaseListItem,
} from "./use-purchase-lists";
import { apiClient } from "@/lib/api-client";
import { ApiError } from "@/lib/api-error";
import { createQueryWrapper, makePurchaseList, makePurchaseListItem } from "@/test-utils";
import { renderMutationHook } from "@/test-utils/invalidation";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const api = vi.mocked(apiClient);
const BOTH = [["purchase-lists"], ["purchase-wishlist"]];

beforeEach(() => {
  vi.clearAllMocks();
});

describe("queries", () => {
  it("fetches every list", async () => {
    const lists = [makePurchaseList()];
    api.get.mockResolvedValue(lists);
    const { result } = renderHook(() => usePurchaseLists(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith("/purchase-lists");
    expect(result.current.data).toEqual(lists);
  });

  it("fetches one list by id", async () => {
    const list = makePurchaseList({ id: "l1" });
    api.get.mockResolvedValue(list);
    const { result } = renderHook(() => usePurchaseList("l1"), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith("/purchase-lists/l1");
  });

  it("doesn't retry a list the API says is missing", async () => {
    // The shared wrapper turns retries off; this one keeps the hook's own rule.
    const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
    const client = new QueryClient();
    api.get.mockRejectedValue(new ApiError("Not found", 404, null));
    const { result } = renderHook(() => usePurchaseList("gone"), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(api.get).toHaveBeenCalledTimes(1);
  });
});

describe("list mutations", () => {
  it("creates a list and refreshes lists and wishlist", async () => {
    api.post.mockResolvedValue(makePurchaseList());
    const { result, invalidatedKeys } = renderMutationHook(() => useCreatePurchaseList());
    result.current.mutate({ name: "Party" });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.post).toHaveBeenCalledWith("/purchase-lists", { name: "Party" });
    expect(invalidatedKeys()).toEqual(BOTH);
  });

  it("updates a list", async () => {
    api.patch.mockResolvedValue(makePurchaseList());
    const { result, invalidatedKeys } = renderMutationHook(() => useUpdatePurchaseList());
    result.current.mutate({ id: "l1", data: { name: "Renamed" } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.patch).toHaveBeenCalledWith("/purchase-lists/l1", { name: "Renamed" });
    expect(invalidatedKeys()).toEqual(BOTH);
  });

  it("deletes a list, dropping its cached detail", async () => {
    api.delete.mockResolvedValue(undefined);
    const { result, invalidatedKeys, queryClient } = renderMutationHook(() =>
      useDeletePurchaseList(),
    );
    queryClient.setQueryData(["purchase-lists", "l1"], makePurchaseList({ id: "l1" }));
    result.current.mutate("l1");
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.delete).toHaveBeenCalledWith("/purchase-lists/l1");
    expect(queryClient.getQueryData(["purchase-lists", "l1"])).toBeUndefined();
    expect(invalidatedKeys()).toEqual(BOTH);
  });

  it("plans a list into a month", async () => {
    api.post.mockResolvedValue(makePurchaseList());
    const { result, invalidatedKeys } = renderMutationHook(() => usePlanPurchaseList());
    const data = { plannedDate: "2027-03-01", category: "SHORT_TERM", tier: "ESSENTIAL" } as const;
    result.current.mutate({ id: "l1", data });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.post).toHaveBeenCalledWith("/purchase-lists/l1/plan", data);
    expect(invalidatedKeys()).toEqual(BOTH);
  });
});

describe("item mutations", () => {
  const a = makePurchaseListItem({ id: "a", unitPrice: 10, quantity: 2 });
  const b = makePurchaseListItem({ id: "b", unitPrice: 5 });
  const seeded = makePurchaseList({ id: "l1", items: [a, b] });

  it("adds an item", async () => {
    api.post.mockResolvedValue(seeded);
    const { result, invalidatedKeys } = renderMutationHook(() => useAddPurchaseListItem());
    const data = { name: "Cups", unitPrice: 3, quantity: 10, bought: false };
    result.current.mutate({ listId: "l1", data });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.post).toHaveBeenCalledWith("/purchase-lists/l1/items", data);
    expect(invalidatedKeys()).toEqual(BOTH);
  });

  it("puts the added item's answer straight into both cached copies", async () => {
    const answer = makePurchaseList({ id: "l1", items: [a, b, makePurchaseListItem()] });
    api.post.mockResolvedValue(answer);
    const { result, queryClient } = renderMutationHook(() => useAddPurchaseListItem());
    queryClient.setQueryData(["purchase-lists", "l1"], seeded);
    queryClient.setQueryData(["purchase-lists"], [seeded]);
    result.current.mutate({ listId: "l1", data: { name: "Cups", quantity: 1 } as never });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(queryClient.getQueryData(["purchase-lists", "l1"])).toEqual(answer);
    expect(queryClient.getQueryData(["purchase-lists"])).toEqual([answer]);
  });

  it("reports the items still being added, and counts them as saving", async () => {
    let finish: (list: unknown) => void = () => {};
    api.post.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { result } = renderMutationHook(() => ({
      add: useAddPurchaseListItem(),
      pending: usePendingListItems("l1"),
      otherList: usePendingListItems("l2"),
      saving: usePurchaseListsSaving(),
    }));
    const data = { name: "Cups", unitPrice: 3, quantity: 10, bought: false };
    act(() => result.current.add.mutate({ listId: "l1", data }));
    await waitFor(() => expect(result.current.pending).toEqual([data]));
    expect(result.current.otherList).toEqual([]);
    expect(result.current.saving).toBe(1);
    act(() => finish(seeded));
    await waitFor(() => expect(result.current.pending).toEqual([]));
    expect(result.current.saving).toBe(0);
  });

  it("deletes an item", async () => {
    api.delete.mockResolvedValue(undefined);
    const { result, invalidatedKeys } = renderMutationHook(() => useDeletePurchaseListItem());
    result.current.mutate({ listId: "l1", itemId: "a" });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.delete).toHaveBeenCalledWith("/purchase-lists/l1/items/a");
    expect(invalidatedKeys()).toEqual(BOTH);
  });

  it("ticks an item bought in both cached copies before the server answers", async () => {
    let resolve: (value: unknown) => void = () => {};
    api.patch.mockReturnValue(new Promise((r) => (resolve = r)));
    const { result, queryClient, invalidatedKeys } = renderMutationHook(() =>
      useUpdatePurchaseListItem(),
    );
    queryClient.setQueryData(["purchase-lists", "l1"], seeded);
    queryClient.setQueryData(["purchase-lists"], [seeded, makePurchaseList({ id: "other" })]);

    result.current.mutate({ listId: "l1", itemId: "a", data: { bought: true } });

    await waitFor(() =>
      expect(queryClient.getQueryData<PurchaseList>(["purchase-lists", "l1"])!.boughtTotal).toBe(
        20,
      ),
    );
    const overview = queryClient.getQueryData<PurchaseList[]>(["purchase-lists"])!;
    expect(overview[0]!.items[0]!.bought).toBe(true);
    expect(overview[1]!.id).toBe("other");
    expect(api.patch).toHaveBeenCalledWith("/purchase-lists/l1/items/a", { bought: true });

    resolve(seeded);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidatedKeys()).toEqual(BOTH);
  });

  it("marks every item bought in one request, in the cache before the server answers", async () => {
    let resolve: (value: unknown) => void = () => {};
    api.patch.mockReturnValue(new Promise((r) => (resolve = r)));
    const { result, queryClient, invalidatedKeys } = renderMutationHook(() =>
      useMarkAllPurchaseListItemsBought(),
    );
    queryClient.setQueryData(["purchase-lists", "l1"], seeded);

    result.current.mutate("l1");

    await waitFor(() =>
      expect(
        queryClient
          .getQueryData<PurchaseList>(["purchase-lists", "l1"])!
          .items.every((i) => i.bought),
      ).toBe(true),
    );
    expect(api.patch).toHaveBeenCalledWith("/purchase-lists/l1/items/bought", { bought: true });

    resolve(seeded);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidatedKeys()).toEqual(BOTH);
  });

  it("rolls the tick back when the update fails", async () => {
    api.patch.mockRejectedValue(new Error("fail"));
    const { result, queryClient } = renderMutationHook(() => useUpdatePurchaseListItem());
    queryClient.setQueryData(["purchase-lists", "l1"], seeded);
    queryClient.setQueryData(["purchase-lists"], [seeded]);
    result.current.mutate({ listId: "l1", itemId: "a", data: { bought: true } });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(queryClient.getQueryData(["purchase-lists", "l1"])).toEqual(seeded);
    expect(queryClient.getQueryData(["purchase-lists"])).toEqual([seeded]);
  });

  it("refetches only after the last of several quick ticks settles", async () => {
    const resolvers: ((value: unknown) => void)[] = [];
    api.patch.mockImplementation(() => new Promise((r) => resolvers.push(r)));
    const { result, invalidatedKeys } = renderMutationHook(() => useUpdatePurchaseListItem());
    result.current.mutate({ listId: "l1", itemId: "a", data: { bought: true } });
    result.current.mutate({ listId: "l1", itemId: "b", data: { bought: true } });
    await waitFor(() => expect(resolvers).toHaveLength(2));

    resolvers[0]!(seeded);
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(2));
    expect(invalidatedKeys()).toEqual([]);

    resolvers[1]!(seeded);
    await waitFor(() => expect(invalidatedKeys()).toEqual(BOTH));
  });

  it("reorders items optimistically and rolls back on failure", async () => {
    api.patch.mockRejectedValue(new Error("fail"));
    const { result, queryClient } = renderMutationHook(() => useReorderPurchaseListItems());
    queryClient.setQueryData(["purchase-lists", "l1"], seeded);
    result.current.mutate({ listId: "l1", orderedIds: ["b", "a"] });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(api.patch).toHaveBeenCalledWith("/purchase-lists/l1/items/reorder", {
      orderedIds: ["b", "a"],
    });
    expect(queryClient.getQueryData(["purchase-lists", "l1"])).toEqual(seeded);
  });

  it("applies the new order to the cache while the reorder is in flight", async () => {
    let resolve: (value: unknown) => void = () => {};
    api.patch.mockReturnValue(new Promise((r) => (resolve = r)));
    const { result, queryClient } = renderMutationHook(() => useReorderPurchaseListItems());
    queryClient.setQueryData(["purchase-lists", "l1"], seeded);
    result.current.mutate({ listId: "l1", orderedIds: ["b", "a"] });
    await waitFor(() =>
      expect(
        queryClient.getQueryData<PurchaseList>(["purchase-lists", "l1"])!.items.map((i) => i.id),
      ).toEqual(["b", "a"]),
    );
    resolve(seeded);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });
});
