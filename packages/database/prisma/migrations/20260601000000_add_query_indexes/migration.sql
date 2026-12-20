-- Add indexes for common query patterns

-- Transactions: filter by status (list view)
CREATE INDEX IF NOT EXISTS "transactions_user_id_status_idx" ON "transactions"("user_id", "status");

-- Transactions: filter by category (list view)
CREATE INDEX IF NOT EXISTS "transactions_user_id_category_id_idx" ON "transactions"("user_id", "category_id");

-- Investments: list parents (where parentId IS NULL) per user
CREATE INDEX IF NOT EXISTS "investments_user_id_parent_id_idx" ON "investments"("user_id", "parent_id");

-- Funds: list parents (where parentId IS NULL) per user
CREATE INDEX IF NOT EXISTS "funds_user_id_parent_id_idx" ON "funds"("user_id", "parent_id");
