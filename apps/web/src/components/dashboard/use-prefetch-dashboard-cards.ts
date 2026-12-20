"use client";

import { useEffect } from "react";
import { noop, usePrefetchQuery, useQueryClient } from "@tanstack/react-query";
import { allowanceQuery, useSafetyMargin, useSafetyMarginLoaded } from "@/features/allowance";
import { incomeCommitmentQuery } from "@/features/commitments";
import { purchaseWishlistQuery } from "@/features/purchase-wishlist";

/**
 * Starts the requests of the dashboard cards that load their own data. The page
 * shows its skeleton until the monthly summary arrives, and these cards mount
 * only after that, so without this their requests would wait for the summary
 * instead of running beside it. The keys match the cards' own queries, so each
 * card picks up the response (or the request in flight) instead of fetching.
 */
export function usePrefetchDashboardCards(month: string) {
  const queryClient = useQueryClient();
  const [margin] = useSafetyMargin();
  const marginLoaded = useSafetyMarginLoaded();

  // The stored margin is read after mount. Before that the margin is the
  // default, and a prefetch with it would be a wasted request when the user
  // chose another margin: the card asks again with the stored one.
  useEffect(() => {
    if (marginLoaded) queryClient.query(allowanceQuery(month, margin)).catch(noop);
  }, [queryClient, marginLoaded, month, margin]);
  usePrefetchQuery(incomeCommitmentQuery(month));
  usePrefetchQuery(purchaseWishlistQuery());
}
