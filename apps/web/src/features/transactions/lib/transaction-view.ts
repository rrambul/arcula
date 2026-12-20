import { TransactionType } from "@arcula/shared-types";
import { NO_FILTERS, statusesForType, type TransactionFilters } from "./transactions";

/** The transactions page's tab and the filters applied to it. */
export interface TransactionViewState {
  tab: TransactionType;
  filters: TransactionFilters;
}

export type TransactionViewAction =
  | { type: "changeTab"; tab: TransactionType }
  | { type: "patchFilters"; patch: Partial<TransactionFilters> }
  | { type: "clearFilters" };

/** The view a page opens on: a tab (expenses by default) and, from a deep link, a search. */
export function initialTransactionView({
  tab = TransactionType.EXPENSE,
  search,
}: { tab?: TransactionType; search?: string } = {}): TransactionViewState {
  const query = search?.trim();
  return { tab, filters: query ? { ...NO_FILTERS, search: query } : NO_FILTERS };
}

/**
 * The rules between the tab and the filters live here, not in the component:
 * a filter that can't apply to the new tab is dropped when the tab changes.
 */
export function transactionViewReducer(
  state: TransactionViewState,
  action: TransactionViewAction,
): TransactionViewState {
  switch (action.type) {
    case "changeTab": {
      const { status } = state.filters;
      return {
        tab: action.tab,
        // A status the new tab can't have (Paid on income, Received on expenses)
        // would silently hide every row, so drop it with the category.
        filters: {
          ...state.filters,
          categoryId: "ALL",
          status:
            status !== "ALL" && !statusesForType(action.tab).includes(status) ? "ALL" : status,
        },
      };
    }
    case "patchFilters":
      return { ...state, filters: { ...state.filters, ...action.patch } };
    case "clearFilters":
      return { ...state, filters: NO_FILTERS };
  }
}
