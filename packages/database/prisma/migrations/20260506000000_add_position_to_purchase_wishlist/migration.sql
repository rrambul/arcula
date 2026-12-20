ALTER TABLE "purchase_wishlist" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;
CREATE INDEX "purchase_wishlist_user_id_position_idx" ON "purchase_wishlist"("user_id", "position");
-- Set initial positions based on planned_date order
UPDATE "purchase_wishlist" SET "position" = sub.row_num - 1 FROM (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY planned_date ASC) as row_num
  FROM "purchase_wishlist"
) sub WHERE "purchase_wishlist".id = sub.id;
