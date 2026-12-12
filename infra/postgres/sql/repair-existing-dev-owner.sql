-- One-time repair for a dev database that a superuser migrated before the owner existed. Its tables, sequences and
-- views are owned by the superuser, so the non-superuser owner cannot ALTER them in a later migration, and the
-- superuser bypasses RLS. Run as the superuser, on that database only, once. Idempotent: REASSIGN OWNED finds nothing
-- to move the second time.
--
--   psql -v ON_ERROR_STOP=1 -v owner_password=... -f infra/postgres/sql/owner-bootstrap.sql   (creates owner + grant)
--   psql -v ON_ERROR_STOP=1 -U gestiaph -d gestiaph -f infra/postgres/sql/repair-existing-dev-owner.sql
--
-- Do not run this against production. It changes ownership of every object the current superuser owns in this DB.
SELECT current_user AS superuser \gset
REASSIGN OWNED BY :"superuser" TO gestiaph_owner;
