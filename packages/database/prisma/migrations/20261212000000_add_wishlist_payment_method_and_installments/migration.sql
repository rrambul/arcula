-- AlterTable
ALTER TABLE "purchase_wishlist" ADD COLUMN     "installments" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "payment_method" VARCHAR(20);
