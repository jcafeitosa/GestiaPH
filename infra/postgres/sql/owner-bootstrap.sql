-- Creates the non-superuser table owner the API runs as, before any migration runs (G-TENANT, FORCE RLS).
-- Run as a superuser on the target database, once per cluster or database. Idempotent: safe to re-run.
--
--   psql -v ON_ERROR_STOP=1 -v owner_password=... -f infra/postgres/sql/owner-bootstrap.sql
--
-- Why it exists: a superuser bypasses RLS even under FORCE, and a non-superuser owner that did not create
-- gestiaph_app cannot grant itself SET on it (no ADMIN option). The superuser grants the membership here, with
-- INHERIT and SET, so migrations and the API can run as the owner from the first statement.
--
-- The owner password is only set when the role is created. To rotate it, ALTER ROLE gestiaph_owner PASSWORD ...

SELECT current_database() AS dbname \gset

-- 1. The runtime role the RLS policies apply to. Migration 0001 creates it too (IF NOT EXISTS), so this is a no-op there.
SELECT NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gestiaph_app') AS app_missing \gset
\if :app_missing
CREATE ROLE gestiaph_app NOLOGIN;
\endif

-- 1b. The relay list login (migration 0087). NOBYPASSRLS, NOINHERIT, no membership in gestiaph_app: it can read the
-- pending-tenant list and call the list function, nothing else. It stays NOLOGIN unless relay_password is given,
-- so no relay connection can authenticate until the operator sets the password.
SELECT NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gestiaph_relay') AS relay_missing \gset
\if :relay_missing
CREATE ROLE gestiaph_relay NOLOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT;
\endif
\if :{?relay_password}
ALTER ROLE gestiaph_relay LOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT PASSWORD :'relay_password';
\endif

-- 2. The table owner. NOSUPERUSER and NOBYPASSRLS are the defaults; stated so the intent is visible.
SELECT NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gestiaph_owner') AS owner_missing \gset
\if :owner_missing
CREATE ROLE gestiaph_owner LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD :'owner_password';
\endif

-- 3. Membership with INHERIT and SET. Re-granting upgrades an existing membership (set_option = false from CREATE ROLE).
GRANT gestiaph_app TO gestiaph_owner WITH INHERIT TRUE, SET TRUE;

-- 4. The owner owns the database and the public schema, so migrations can ALTER the tables they create.
ALTER DATABASE :"dbname" OWNER TO gestiaph_owner;
ALTER SCHEMA public OWNER TO gestiaph_owner;
