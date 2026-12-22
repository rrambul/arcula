"use client";

import { create } from "zustand";
import type { TransactionStatus, TransactionType } from "@arcula/shared-types";

/** Values a caller fills in for the user, e.g. a wishlist item just bought. */
export interface NewTransactionPrefill {
  title?: string;
  amount?: number;
  /** `YYYY-MM-DD`. */
  date?: string;
  status?: TransactionStatus;
  /** Opens the form as a monthly recurring transaction (a salary, a bill). */
  recurring?: boolean;
}

/** Which AI cards a review request regenerates. */
export type ReviewRequestMode = "missing" | "all";

interface UiState {
  /**
   * The app-wide new-transaction dialog (mounted once in the dashboard layout).
   * `type` outlives `open` so the form doesn't change type while it animates out.
   * `openedOn` is the path it was opened on: the dialog closes when the route
   * changes, like a dialog that belongs to the page.
   */
  newTransaction: {
    open: boolean;
    type?: TransactionType;
    prefill?: NewTransactionPrefill;
    openedOn?: string;
    /**
     * Opened by quick add: the form shows only amount, title, category and
     * date, dated today, with the rest folded under "More details".
     */
    quick?: boolean;
  };
  /**
   * Without a type, opens on `pageTransactionType` (e.g. quick-add on the Income
   * tab). `prefill` starts the form with those values instead of blank ones.
   */
  openNewTransaction: (type?: TransactionType, prefill?: NewTransactionPrefill) => void;
  /** Quick add (sidebar button, phone "+"): the short form, on the page's type. */
  openQuickAdd: () => void;
  closeNewTransaction: () => void;
  /**
   * The global search dialog (mounted once in the dashboard layout, opened by
   * the sidebar's search button and by ⌘K / Ctrl+K).
   */
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  toggleSearch: () => void;
  /** The type the current page is showing, if it has one (the Transactions tab). */
  pageTransactionType?: TransactionType;
  setPageTransactionType: (type: TransactionType | undefined) => void;
  /**
   * Set by the AI Review page's header button. Every mounted on-demand AI card
   * answers each new request (see `usePersistedAi`): "missing" generates only
   * the cards with no result yet, so finished ones keep theirs and no tokens
   * are spent on them; "all" regenerates every card. `count` makes each press
   * a new request.
   */
  reviewRequest: { count: number; mode: ReviewRequestMode };
  requestMonthlyReview: (mode?: ReviewRequestMode) => void;
}

/** The path a dialog opened on (none during a server render). */
function currentPath(): string | undefined {
  return typeof window === "undefined" ? undefined : window.location.pathname;
}

/**
 * Client-only UI state that more than one part of the app reads or drives:
 * dialogs opened from anywhere and app-wide commands. Server data stays in
 * React Query; never copy it in here.
 */
export const useUiStore = create<UiState>()((set) => ({
  newTransaction: { open: false },
  openNewTransaction: (type, prefill) =>
    set((s) => ({
      newTransaction: {
        open: true,
        type: type ?? s.pageTransactionType,
        prefill,
        openedOn: currentPath(),
      },
    })),
  openQuickAdd: () =>
    set((s) => ({
      newTransaction: {
        open: true,
        type: s.pageTransactionType,
        openedOn: currentPath(),
        quick: true,
      },
    })),
  closeNewTransaction: () => set((s) => ({ newTransaction: { ...s.newTransaction, open: false } })),
  searchOpen: false,
  setSearchOpen: (open) => set({ searchOpen: open }),
  toggleSearch: () => set((s) => ({ searchOpen: !s.searchOpen })),
  pageTransactionType: undefined,
  setPageTransactionType: (type) => set({ pageTransactionType: type }),
  reviewRequest: { count: 0, mode: "missing" },
  requestMonthlyReview: (mode = "missing") =>
    set((s) => ({ reviewRequest: { count: s.reviewRequest.count + 1, mode } })),
}));
