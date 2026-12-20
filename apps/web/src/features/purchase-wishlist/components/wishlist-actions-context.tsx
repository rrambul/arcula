"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { PurchaseWishlistItem } from "@arcula/shared-types";

/**
 * What a row's buttons do. The page (`WishlistList`) owns the dialogs and the
 * mutation, so it provides these once instead of passing six callbacks through
 * the month list and every row.
 */
export interface WishlistActions {
  onMarkPurchased: (item: PurchaseWishlistItem) => void;
  onMarkNotPurchased: (item: PurchaseWishlistItem) => void;
  onSchedule: (item: PurchaseWishlistItem) => void;
  onUnschedule: (item: PurchaseWishlistItem) => void;
  onEdit: (item: PurchaseWishlistItem) => void;
  onDelete: (item: PurchaseWishlistItem) => void;
}

const WishlistActionsContext = createContext<WishlistActions | null>(null);

export function WishlistActionsProvider({
  value,
  children,
}: {
  value: WishlistActions;
  children: ReactNode;
}) {
  return (
    <WishlistActionsContext.Provider value={value}>{children}</WishlistActionsContext.Provider>
  );
}

export function useWishlistActions(): WishlistActions {
  const actions = useContext(WishlistActionsContext);
  if (!actions) throw new Error("useWishlistActions must be used within WishlistActionsProvider");
  return actions;
}
