-- AlterTable: Add fund_id to installment_purchases
ALTER TABLE "installment_purchases" ADD COLUMN "fund_id" UUID;

-- CreateIndex: Index for fund_id foreign key
CREATE INDEX "installment_purchases_fund_id_idx" ON "installment_purchases"("fund_id");

-- AddForeignKey: Link installment_purchases to funds
ALTER TABLE "installment_purchases" ADD CONSTRAINT "installment_purchases_fund_id_fkey" 
  FOREIGN KEY ("fund_id") REFERENCES "funds"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Enable RLS on installment_purchases (if not already enabled)
ALTER TABLE "installment_purchases" ENABLE ROW LEVEL SECURITY;

-- Create RLS policy for installment_purchases (user can only access their own)
DROP POLICY IF EXISTS "Users can manage their own installment purchases" ON "installment_purchases";
CREATE POLICY "Users can manage their own installment purchases"
  ON "installment_purchases"
  FOR ALL
  USING (auth.uid() = user_id);
