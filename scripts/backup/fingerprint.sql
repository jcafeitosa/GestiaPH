-- Structural and count fingerprint of a GestiaPH database. Read-only.
-- Used by pg-backup.sh (origin, written into the manifest) and pg-restore-drill.sh (restored copy, compared to it).
--
-- Run it as a role that bypasses RLS (superuser, or BYPASSRLS). A role subject to FORCE RLS sees only the rows of
-- the current tenant, so the counts would be wrong and the comparison would pass or fail for the wrong reason.
--
--   psql -X -A -t -v ON_ERROR_STOP=1 -v key_table=coproperties -f scripts/backup/fingerprint.sql
--
-- Tenant tables are the public base tables with a coproperty_id column, the same definition as the G-TENANT
-- inventory test (apps/api/src/tenant/rls-inventory.test.ts).
SELECT json_build_object(
  'server_version', current_setting('server_version'),
  'database', current_database(),
  'public_table_count', (
    SELECT count(*)
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind = 'r'
  ),
  'key_table', :'key_table',
  'key_table_rows', (SELECT count(*) FROM :"key_table"),
  'tenant_tables', (
    SELECT coalesce(json_agg(t.relname ORDER BY t.relname), '[]'::json)
      FROM (
        SELECT c.relname
          FROM pg_class c
          JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname = 'public' AND c.relkind = 'r'
           AND EXISTS (SELECT 1 FROM pg_attribute a
                        WHERE a.attrelid = c.oid AND a.attname = 'coproperty_id' AND NOT a.attisdropped)
      ) t
  ),
  'tenant_tables_force_rls', (
    SELECT coalesce(json_agg(t.relname ORDER BY t.relname), '[]'::json)
      FROM (
        SELECT c.relname
          FROM pg_class c
          JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relforcerowsecurity
           AND EXISTS (SELECT 1 FROM pg_attribute a
                        WHERE a.attrelid = c.oid AND a.attname = 'coproperty_id' AND NOT a.attisdropped)
      ) t
  ),
  'database_bytes', pg_database_size(current_database())
);
