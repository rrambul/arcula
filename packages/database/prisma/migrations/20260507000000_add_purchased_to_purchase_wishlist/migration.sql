-- Add purchased boolean to purchase_wishlist
ALTER TABLE "purchase_wishlist" ADD COLUMN "purchased" BOOLEAN NOT NULL DEFAULT false;
