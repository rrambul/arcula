import {
  queryOptions,
  useQuery,
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { PurchaseWishlistItem } from "@arcula/shared-types";
import type {
  CreatePurchaseWishlistItemInput,
  UpdatePurchaseWishlistItemInput,
} from "@arcula/shared-validators";

const WISHLIST_KEY = ["purchase-wishlist"];
/** The purchase lists query: a list shows where its wishlist entry is planned. */
const PURCHASE_LISTS_KEY = ["purchase-lists"];

/**
 * The month allowance the fit badges are measured against. Scheduling or
 * unscheduling an item adds or removes a transaction in its month, and moving
 * or deleting one changes which months the page asks about, so any of these
 * leaves the cached "what's free" stale. Commitments read the same planned
 * expenses, so a change to an item's transaction refreshes them too.
 */
function invalidateAllowance(queryClient: QueryClient, { commitments = false } = {}) {
  void queryClient.invalidateQueries({ queryKey: ["allowance-months"] });
  void queryClient.invalidateQueries({ queryKey: ["allowance"] });
  if (commitments) void queryClient.invalidateQueries({ queryKey: ["income-commitment"] });
}

/** The wishlist query, shared by the hook and the dashboard's prefetch. */
export function purchaseWishlistQuery() {
  return queryOptions({
    queryKey: WISHLIST_KEY,
    queryFn: () => apiClient.get<PurchaseWishlistItem[]>("/purchase-wishlist"),
  });
}

export function usePurchaseWishlist() {
  return useQuery(purchaseWishlistQuery());
}

export function useCreateWishlistItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreatePurchaseWishlistItemInput) =>
      apiClient.post<PurchaseWishlistItem>("/purchase-wishlist", data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: WISHLIST_KEY });
    },
  });
}

export function useUpdateWishlistItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdatePurchaseWishlistItemInput }) =>
      apiClient.patch<PurchaseWishlistItem>(`/purchase-wishlist/${id}`, data),
    onSuccess: (_item, { data }) => {
      void queryClient.invalidateQueries({ queryKey: WISHLIST_KEY });
      // A purchase list shows the month its entry is planned in.
      void queryClient.invalidateQueries({ queryKey: PURCHASE_LISTS_KEY });
      // Unlinking (`transactionId: null`) touches the item's transaction.
      invalidateAllowance(queryClient, { commitments: data.transactionId !== undefined });
    },
  });
}

export function useDeleteWishlistItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/purchase-wishlist/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: WISHLIST_KEY });
      // Deleting a list's entry un-plans the list.
      void queryClient.invalidateQueries({ queryKey: PURCHASE_LISTS_KEY });
      invalidateAllowance(queryClient);
    },
  });
}

/**
 * Schedules a wishlist item against a transaction — either creating a planned
 * expense (send `categoryId`) or linking an existing one (send `transactionId`).
 * Touches transactions and the summary too, so invalidate those as well.
 */
export function useScheduleWishlistItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: { categoryId?: string; transactionId?: string };
    }) => apiClient.post<PurchaseWishlistItem>(`/purchase-wishlist/${id}/schedule`, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: WISHLIST_KEY });
      void queryClient.invalidateQueries({ queryKey: ["transactions"] });
      void queryClient.invalidateQueries({ queryKey: ["summary"] });
      invalidateAllowance(queryClient, { commitments: true });
    },
  });
}

// Shared by useReorderWishlist and useMoveWishlistItemMonth: a cross-month drag
// fires one of each, so they must share a scope (serialized server calls) and a
// mutation key (only the last one to settle refetches).
const REORDER_MUTATION_KEY = ["purchase-wishlist-reorder"];
const REORDER_SCOPE = { id: "purchase-wishlist-reorder" };

/**
 * Moves an item to another month (drag between months / "push to next month").
 * Optimistic like reorder so the item doesn't snap back mid-flight.
 */
export function useMoveWishlistItemMonth() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: REORDER_MUTATION_KEY,
    scope: REORDER_SCOPE,
    mutationFn: ({ id, plannedDate }: { id: string; plannedDate: string }) =>
      apiClient.patch<PurchaseWishlistItem>(`/purchase-wishlist/${id}`, { plannedDate }),
    onMutate: async ({ id, plannedDate }) => {
      await queryClient.cancelQueries({ queryKey: WISHLIST_KEY });
      const previous = queryClient.getQueryData<PurchaseWishlistItem[]>(WISHLIST_KEY);
      if (previous) {
        queryClient.setQueryData<PurchaseWishlistItem[]>(
          WISHLIST_KEY,
          previous.map((item) =>
            item.id === id ? { ...item, plannedDate: new Date(plannedDate) } : item,
          ),
        );
      }
      return { previous };
    },
    onSuccess: () => {
      // The planned month a purchase list shows. Not part of the wishlist's
      // optimistic state, so it refreshes right away rather than on the last settle.
      void queryClient.invalidateQueries({ queryKey: PURCHASE_LISTS_KEY });
      invalidateAllowance(queryClient);
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(WISHLIST_KEY, context.previous);
      }
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: REORDER_MUTATION_KEY }) === 1) {
        void queryClient.invalidateQueries({ queryKey: WISHLIST_KEY });
      }
    },
  });
}

export function useReorderWishlist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: REORDER_MUTATION_KEY,
    // Serialize reorders: rapid consecutive drags each send the FULL order
    // computed from the optimistically updated cache, so requests must reach
    // the server in submission order or an earlier payload can win and
    // silently revert the later drag.
    scope: REORDER_SCOPE,
    mutationFn: (orderedIds: string[]) =>
      apiClient.patch("/purchase-wishlist/reorder", { orderedIds }),
    // Optimistically apply the new positions so dropped items don't snap back
    // while the server round-trip is in flight.
    onMutate: async (orderedIds) => {
      await queryClient.cancelQueries({ queryKey: WISHLIST_KEY });
      const previous = queryClient.getQueryData<PurchaseWishlistItem[]>(WISHLIST_KEY);
      if (previous) {
        const positionById = new Map(orderedIds.map((id, index) => [id, index]));
        queryClient.setQueryData<PurchaseWishlistItem[]>(
          WISHLIST_KEY,
          previous.map((item) => ({
            ...item,
            position: positionById.get(item.id) ?? item.position,
          })),
        );
      }
      return { previous };
    },
    onError: (_error, _orderedIds, context) => {
      if (context?.previous) {
        queryClient.setQueryData(WISHLIST_KEY, context.previous);
      }
    },
    onSettled: () => {
      // Only refetch once the last queued reorder settles, so an earlier
      // reorder's refetch can't clobber a later one's optimistic state.
      if (queryClient.isMutating({ mutationKey: REORDER_MUTATION_KEY }) === 1) {
        void queryClient.invalidateQueries({ queryKey: WISHLIST_KEY });
      }
    },
  });
}
