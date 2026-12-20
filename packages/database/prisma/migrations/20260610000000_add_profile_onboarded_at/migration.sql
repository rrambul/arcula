-- Add a first-run onboarding flag to profiles.
ALTER TABLE "profiles" ADD COLUMN "onboarded_at" TIMESTAMP(3);

-- Existing users are already established — treat them as already onboarded so
-- the first-run wizard only shows for brand-new accounts (onboarded_at IS NULL).
UPDATE "profiles" SET "onboarded_at" = "created_at" WHERE "onboarded_at" IS NULL;
