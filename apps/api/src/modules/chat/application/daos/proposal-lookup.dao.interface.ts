import type { CategoryType, TransactionStatus, TransactionType } from "@arcula/database";

export interface LookupCategoryRow {
  id: string;
  name: string;
  type: CategoryType;
}

/** One transaction with everything a proposal checks or shows about it. Decimals already numbers. */
export interface LookupTransactionRow {
  id: string;
  title: string;
  amount: number;
  date: Date;
  type: TransactionType;
  status: TransactionStatus;
  categoryId: string;
  installmentPurchaseId: string | null;
  recurringGroupId: string | null;
  categoryName: string;
}

/**
 * A DAO: the lookups the action registry makes while resolving a proposal's
 * names to ids and rendering its preview. Every method is scoped to the user,
 * which is what makes cross-tenant ids impossible, and every one only reads:
 * the writes a proposal leads to go through the domain use cases in ActionDeps.
 */
export interface IProposalLookupDao {
  /** The user's categories named `name`, ignoring case, narrowed to `type` when given. */
  findCategoriesByName(
    userId: string,
    name: string,
    type?: CategoryType,
  ): Promise<LookupCategoryRow[]>;
  /** The names of the user's categories, narrowed to `type` when given, at most `limit` of them. */
  listCategoryNames(
    userId: string,
    options: { type?: CategoryType; limit: number },
  ): Promise<string[]>;
  /** One of the user's categories by id. Null when it is not theirs, which is indistinguishable from not existing. */
  findCategory(userId: string, id: string): Promise<LookupCategoryRow | null>;
  /** Whether the user already has a category of `type` named `name`, ignoring case. */
  categoryExists(userId: string, name: string, type: CategoryType): Promise<boolean>;
  /** One of the user's transactions by id, with its category's name. Null when it is not theirs. */
  findTransaction(userId: string, id: string): Promise<LookupTransactionRow | null>;
}

export const PROPOSAL_LOOKUP_DAO = Symbol("IProposalLookupDao");
