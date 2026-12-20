-- CreateTable
CREATE TABLE "funds" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "parent_id" UUID,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500),
    "amount" DECIMAL(12,2) NOT NULL,
    "category_id" UUID,
    "date" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "funds_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "funds_user_id_idx" ON "funds"("user_id");

-- CreateIndex
CREATE INDEX "funds_parent_id_idx" ON "funds"("parent_id");

-- CreateIndex
CREATE INDEX "funds_category_id_idx" ON "funds"("category_id");

-- CreateIndex
CREATE INDEX "funds_date_idx" ON "funds"("date");

-- AddForeignKey
ALTER TABLE "funds" ADD CONSTRAINT "funds_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "funds" ADD CONSTRAINT "funds_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "funds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "funds" ADD CONSTRAINT "funds_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable transactions - add fundId column
ALTER TABLE "transactions" ADD COLUMN "fund_id" UUID;

-- CreateIndex
CREATE INDEX "transactions_fund_id_idx" ON "transactions"("fund_id");

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_fund_id_fkey" FOREIGN KEY ("fund_id") REFERENCES "funds"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Enable RLS on funds table
ALTER TABLE "funds" ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can only see their own funds
CREATE POLICY "Users can view their own funds" ON "funds"
  FOR SELECT
  USING (user_id = auth.uid());

-- RLS Policy: Users can insert their own funds
CREATE POLICY "Users can insert their own funds" ON "funds"
  FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- RLS Policy: Users can update their own funds
CREATE POLICY "Users can update their own funds" ON "funds"
  FOR UPDATE
  USING (user_id = auth.uid());

-- RLS Policy: Users can delete their own funds
CREATE POLICY "Users can delete their own funds" ON "funds"
  FOR DELETE
  USING (user_id = auth.uid());
