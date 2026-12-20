-- Protect _prisma_migrations table from public access via PostgREST
-- No policies = no access via anon/authenticated roles (only superuser/service_role)
ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
