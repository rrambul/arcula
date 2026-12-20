-- Add is_planned column to funds and index

-- Add column (default false)
ALTER TABLE "funds" ADD COLUMN "is_planned" boolean DEFAULT false NOT NULL;

-- Create composite index for user_id + is_planned
CREATE INDEX "funds_user_id_is_planned_idx" ON "funds"("user_id","is_planned");

-- Ensure Row-Level Security is enabled on funds (idempotent if already enabled)
ALTER TABLE "funds" ENABLE ROW LEVEL SECURITY;

-- Note: RLS policies for funds already exist in earlier migrations. This migration only ensures the column and index exist.
