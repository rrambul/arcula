/** How many transactions are filed under one category. */
export interface CategoryUsageRow {
  categoryId: string;
  transactionCount: number;
}

/**
 * A DAO: a category's usage is counted over the transactions table, which the
 * transactions module owns. The count is what stops a delete (the foreign key
 * refuses to drop a category still in use) and what the apps show before a
 * delete or a type change.
 */
export interface ICategoryUsageDao {
  /** Every category of the user that has at least one transaction. */
  countByCategory(userId: string): Promise<CategoryUsageRow[]>;
  /** The transactions filed under one of the user's categories. */
  countForCategory(categoryId: string, userId: string): Promise<number>;
}

export const CATEGORY_USAGE_DAO = Symbol("ICategoryUsageDao");
