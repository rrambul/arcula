import { useMemo } from "react";
import { toMonthString } from "@arcula/shared-utils";
import { allowanceMonthsFor, useAllowanceByMonths, useSafetyMargin } from "@/features/allowance";
import { fitByPurchaseList, purchaseListEntryMonths, type ItemFit } from "../lib/fit";
import { usePurchaseWishlist } from "./use-purchase-wishlist";

export type { ItemFit };

/**
 * Whether each planned purchase list fits its month, keyed by the list's id —
 * the same answer the list's entry shows on the wishlist. Lives in `api/` so the
 * purchase-lists feature can import it without going through this feature's
 * barrel, which imports purchase-lists and would close a cycle.
 */
export function usePurchaseListFits(): Map<string, ItemFit> {
  const { data: items } = usePurchaseWishlist();
  const [margin] = useSafetyMargin();
  const months = useMemo(
    () => allowanceMonthsFor(purchaseListEntryMonths(items ?? []), toMonthString(new Date())),
    [items],
  );
  const { byMonth } = useAllowanceByMonths(months, margin);
  return useMemo(() => fitByPurchaseList(items ?? [], byMonth), [items, byMonth]);
}
