-- Alter purchase_wishlist add category column
ALTER TABLE "purchase_wishlist" ADD COLUMN "category" VARCHAR(20) NOT NULL DEFAULT 'SHORT_TERM';
