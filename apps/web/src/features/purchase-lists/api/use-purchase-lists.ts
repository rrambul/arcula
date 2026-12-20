import {
  queryOptions,
  useIsMutating,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type { PurchaseList } from "@arcula/shared-types";
import type {
  CreatePurchaseListInput,
  CreatePurchaseListItemInput,
  UpdatePurchaseListInput,
  UpdatePurchaseListItemInput,
} from "@arcula/shared-validators";
import { apiClient } from "@/lib/api-client";
import { ApiError } from "@/lib/api-error";
import { applyItemPatch, markAllBought, reorderItems } from "../lib/purchase-list-math";
import type { PlanListPayload } from "../lib/purchase-list-form";

const LISTS_KEY = ["purchase-lists"];
const listKey = (id: string) => ["purchase-lists", id];

// Every list mutation's key starts with LISTS_KEY, so one partial match counts
// them all for the "Saving…" indicator.
const ADD_ITEM_KEY = [...LISTS_KEY, "add-item"];

/** Every list, newest first, items in position order. */
export function purchaseListsQuery() {
  return queryOptions({
    queryKey: LISTS_KEY,
    queryFn: () => apiClient.get<PurchaseList[]>("/purchase-lists"),
  });
}

export function usePurchaseLists() {
  return useQuery(purchaseListsQuery());
}

export function usePurchaseList(id: string) {
  return useQuery({
    queryKey: listKey(id),
    queryFn: () => apiClient.get<PurchaseList>(`/purchase-lists/${id}`),
    // A missing or foreign list answers 4xx: show "not found" now instead of retrying.
    retry: (failureCount, error) =>
      !(error instanceof ApiError && error.statusCode < 500) && failureCount < 2,
  });
}

/**
 * A list change moves its wishlist entry too (the API keeps the entry's title
 * and price on the list), so every list mutation refreshes both.
 */
function invalidateListsAndWishlist(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: LISTS_KEY });
  void queryClient.invalidateQueries({ queryKey: ["purchase-wishlist"] });
}

export function useCreatePurchaseList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [...LISTS_KEY, "create"],
    mutationFn: (data: CreatePurchaseListInput) =>
      apiClient.post<PurchaseList>("/purchase-lists", data),
    onSuccess: () => invalidateListsAndWishlist(queryClient),
  });
}

export function useUpdatePurchaseList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [...LISTS_KEY, "update"],
    mutationFn: ({ id, data }: { id: string; data: UpdatePurchaseListInput }) =>
      apiClient.patch<PurchaseList>(`/purchase-lists/${id}`, data),
    onSuccess: () => invalidateListsAndWishlist(queryClient),
  });
}

export function useDeletePurchaseList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [...LISTS_KEY, "delete"],
    mutationFn: (id: string) => apiClient.delete(`/purchase-lists/${id}`),
    onSuccess: (_data, id) => {
      // The detail page is leaving; don't refetch a list that no longer exists.
      queryClient.removeQueries({ queryKey: listKey(id) });
      invalidateListsAndWishlist(queryClient);
    },
  });
}

export interface AddListItemVariables {
  listId: string;
  data: CreatePurchaseListItemInput;
}

/**
 * Appends an item. Adds queue one behind the other (the quick-add row clears at
 * once, so several can be in flight) and each answer goes straight into the
 * cache, so the real row replaces its pending placeholder in the same render.
 */
export function useAddPurchaseListItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ADD_ITEM_KEY,
    scope: { id: "purchase-list-add-item" },
    mutationFn: ({ listId, data }: AddListItemVariables) =>
      apiClient.post<PurchaseList>(`/purchase-lists/${listId}/items`, data),
    onSuccess: (list) => {
      queryClient.setQueryData(listKey(list.id), list);
      queryClient.setQueryData<PurchaseList[]>(LISTS_KEY, (lists) =>
        lists?.map((l) => (l.id === list.id ? list : l)),
      );
      invalidateListsAndWishlist(queryClient);
    },
  });
}

/** The items still on their way to `listId`, in the order they were added. */
export function usePendingListItems(listId: string): CreatePurchaseListItemInput[] {
  const pending = useMutationState({
    filters: { mutationKey: ADD_ITEM_KEY, status: "pending" },
    select: (mutation) => mutation.state.variables as AddListItemVariables | undefined,
  });
  return pending.flatMap((v) => (v?.listId === listId ? [v.data] : []));
}

/** How many list changes are on their way to the server. */
export function usePurchaseListsSaving(): number {
  return useIsMutating({ mutationKey: LISTS_KEY });
}

/** Rewrites one cached list (detail and overview copies) with `update`; returns the old values. */
async function patchCachedList(
  queryClient: QueryClient,
  listId: string,
  update: (list: PurchaseList) => PurchaseList,
) {
  await queryClient.cancelQueries({ queryKey: LISTS_KEY });
  const previousList = queryClient.getQueryData<PurchaseList>(listKey(listId));
  const previousLists = queryClient.getQueryData<PurchaseList[]>(LISTS_KEY);
  if (previousList) queryClient.setQueryData(listKey(listId), update(previousList));
  if (previousLists) {
    queryClient.setQueryData(
      LISTS_KEY,
      previousLists.map((list) => (list.id === listId ? update(list) : list)),
    );
  }
  return { listId, previousList, previousLists };
}

function restoreCachedList(
  queryClient: QueryClient,
  context: Awaited<ReturnType<typeof patchCachedList>> | undefined,
) {
  if (!context) return;
  if (context.previousList) queryClient.setQueryData(listKey(context.listId), context.previousList);
  if (context.previousLists) queryClient.setQueryData(LISTS_KEY, context.previousLists);
}

// Item edits and reorders are optimistic and share a key: rapid ticks each
// patch the cache, and only the last one to settle refetches, so an earlier
// refetch can't flip a later tick back while its request is in flight.
const ITEM_MUTATION_KEY = [...LISTS_KEY, "item-change"];

function useSettleItemChange() {
  const queryClient = useQueryClient();
  return () => {
    if (queryClient.isMutating({ mutationKey: ITEM_MUTATION_KEY }) === 1) {
      invalidateListsAndWishlist(queryClient);
    }
  };
}

/** Edits one item (including ticking it bought); the cached totals update at once. */
export function useUpdatePurchaseListItem() {
  const queryClient = useQueryClient();
  const onSettled = useSettleItemChange();
  return useMutation({
    mutationKey: ITEM_MUTATION_KEY,
    mutationFn: ({
      listId,
      itemId,
      data,
    }: {
      listId: string;
      itemId: string;
      data: UpdatePurchaseListItemInput;
    }) => apiClient.patch<PurchaseList>(`/purchase-lists/${listId}/items/${itemId}`, data),
    onMutate: ({ listId, itemId, data }) =>
      patchCachedList(queryClient, listId, (list) => applyItemPatch(list, itemId, data)),
    onError: (_error, _vars, context) => restoreCachedList(queryClient, context),
    onSettled,
  });
}

export function useReorderPurchaseListItems() {
  const queryClient = useQueryClient();
  const onSettled = useSettleItemChange();
  return useMutation({
    mutationKey: ITEM_MUTATION_KEY,
    // Each reorder sends the full order computed from the optimistic cache, so
    // they must reach the server in the order they were made.
    scope: { id: "purchase-list-reorder" },
    mutationFn: ({ listId, orderedIds }: { listId: string; orderedIds: string[] }) =>
      apiClient.patch<PurchaseList>(`/purchase-lists/${listId}/items/reorder`, { orderedIds }),
    onMutate: ({ listId, orderedIds }) =>
      patchCachedList(queryClient, listId, (list) => reorderItems(list, orderedIds)),
    onError: (_error, _vars, context) => restoreCachedList(queryClient, context),
    onSettled,
  });
}

/** Ticks every item of a list as bought in one request; the cached totals update at once. */
export function useMarkAllPurchaseListItemsBought() {
  const queryClient = useQueryClient();
  const onSettled = useSettleItemChange();
  return useMutation({
    mutationKey: ITEM_MUTATION_KEY,
    mutationFn: (listId: string) =>
      apiClient.patch<PurchaseList>(`/purchase-lists/${listId}/items/bought`, { bought: true }),
    onMutate: (listId) => patchCachedList(queryClient, listId, markAllBought),
    onError: (_error, _listId, context) => restoreCachedList(queryClient, context),
    onSettled,
  });
}

export function useDeletePurchaseListItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [...LISTS_KEY, "delete-item"],
    mutationFn: ({ listId, itemId }: { listId: string; itemId: string }) =>
      apiClient.delete(`/purchase-lists/${listId}/items/${itemId}`),
    onSuccess: () => invalidateListsAndWishlist(queryClient),
  });
}

/** Plans a list into a month: the API creates its one wishlist entry. */
export function usePlanPurchaseList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [...LISTS_KEY, "plan"],
    mutationFn: ({ id, data }: { id: string; data: PlanListPayload }) =>
      apiClient.post<PurchaseList>(`/purchase-lists/${id}/plan`, data),
    onSuccess: () => invalidateListsAndWishlist(queryClient),
  });
}
