-- Account deletion runs in steps (mark the profile, delete the Supabase login,
-- cascade the rows), so no database transaction stays open across the call to
-- Supabase. The mark lets the hourly sweep finish a deletion that stopped
-- between steps.
ALTER TABLE "profiles" ADD COLUMN "deletion_requested_at" TIMESTAMP(3);
