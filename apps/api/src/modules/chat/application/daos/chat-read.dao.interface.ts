import type { CategoryType, TransactionStatus, TransactionType } from "@arcula/database";

/** What `query_transactions` narrows by. The text filters arrive trimmed and non-empty, or not at all. */
export interface ChatTransactionFilters {
  range: { start: Date; end: Date };
  type?: TransactionType;
  /** Partial, case-insensitive match on the category's name. */
  categoryName?: string;
  /** Partial, case-insensitive match on the title. */
  search?: string;
  sort: "amount_desc" | "date_desc";
  /** Rows to return; the count and total still cover every match. */
  take: number;
}

/** One transaction as the model sees it, with the category it is filed under. Decimals already numbers. */
export interface ChatTransactionRow {
  id: string;
  title: string;
  amount: number;
  date: Date;
  type: TransactionType;
  status: TransactionStatus;
  categoryName: string;
}

export interface ChatTransactionQuery {
  /** Every transaction the filters match, not only the returned rows. */
  count: number;
  totalAmount: number;
  rows: ChatTransactionRow[];
}

export interface ChatCategoryRow {
  id: string;
  name: string;
  type: CategoryType;
}

export interface ChatWishlistFilters {
  /** False leaves out the items already marked as purchased. */
  includePurchased: boolean;
  /** The term to narrow by, when the model asked for one. */
  category?: "SHORT_TERM" | "LONG_TERM";
}

/** One wishlist item as the model sees it. Decimals already numbers. */
export interface ChatWishlistItemRow {
  title: string;
  description: string | null;
  price: number;
  plannedDate: Date;
  /** The term: SHORT_TERM or LONG_TERM. */
  category: string;
  /** How the user plans to pay; null when not decided. */
  paymentMethod: string | null;
  /** How many installments the price is split into; 1 = paid in one go. */
  installments: number;
  purchased: boolean;
}

/**
 * A DAO: what the assistant's read tools look at. The model calls those tools
 * on its own, so every method here only reads, and every one is scoped to the
 * user.
 */
export interface IChatReadDao {
  /** The matching transactions' count and total, plus the first `take` rows in the requested order. */
  queryTransactions(userId: string, filters: ChatTransactionFilters): Promise<ChatTransactionQuery>;
  /** The user's categories: id, name and type. */
  listCategories(userId: string): Promise<ChatCategoryRow[]>;
  /** The user's wishlist in display order. */
  listWishlistItems(userId: string, filters: ChatWishlistFilters): Promise<ChatWishlistItemRow[]>;
}

export const CHAT_READ_DAO = Symbol("IChatReadDao");
