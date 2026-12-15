-- Creates the non-superuser table owner the API runs as, before any migration runs (G-TENANT, FORCE RLS).
-- Run as a superuser on the target database, once per cluster or database. Idempotent: safe to re-run.
--
--   psql -v ON_ERROR_STOP=1 -v owner_password=... -v api_password=... -f infra/postgres/sql/owner-bootstrap.sql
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

-- 1b. The relay login (migrations 0091, 0133, 0145). NOBYPASSRLS, NOINHERIT, no membership in gestiaph_app: it can
-- read the pending-tenant list and call the list function (0091), relay the platform outbox (0133), and fetch/mark
-- one scoped tenant's events in event_store (0145, RF-175); nothing else. It stays NOLOGIN unless relay_password
-- is given, so no relay connection can authenticate until the operator sets the password.
SELECT NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gestiaph_relay') AS relay_missing \gset
\if :relay_missing
CREATE ROLE gestiaph_relay NOLOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT;
\endif
\if :{?relay_password}
ALTER ROLE gestiaph_relay LOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT PASSWORD :'relay_password';
\endif

-- 1c. The auth login (Better Auth tables only). NOBYPASSRLS, NOINHERIT, no membership in gestiaph_app or gestiaph_api:
-- it reads and writes only the auth tables, through the grants and policies of the auth role migration. It stays
-- NOLOGIN unless auth_password is given, so no auth connection can authenticate until the operator sets the password.
SELECT NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gestiaph_auth') AS auth_missing \gset
\if :auth_missing
CREATE ROLE gestiaph_auth NOLOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT;
\endif
\if :{?auth_password}
ALTER ROLE gestiaph_auth LOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT PASSWORD :'auth_password';
\endif

-- 2. The table owner. NOSUPERUSER and NOBYPASSRLS are the defaults; stated so the intent is visible.
SELECT NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gestiaph_owner') AS owner_missing \gset
\if :owner_missing
CREATE ROLE gestiaph_owner LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD :'owner_password';
\endif

-- 3. Membership with INHERIT and SET. Re-granting upgrades an existing membership (set_option = false from CREATE ROLE).
GRANT gestiaph_app TO gestiaph_owner WITH INHERIT TRUE, SET TRUE;

-- 3b. The API login (ADR-036, P0 G-TENANT). The API connects as this role, never as the owner. It has no membership in
-- gestiaph_owner, so SET ROLE gestiaph_owner fails, and it does not own the tables, so it cannot ALTER them to lift FORCE
-- RLS. It reaches gestiaph_app only through SET (INHERIT FALSE), which the tenant middleware needs. Migrations keep using
-- gestiaph_owner with their own credential.
SELECT NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gestiaph_api') AS api_missing \gset
\if :api_missing
CREATE ROLE gestiaph_api LOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT PASSWORD :'api_password';
\endif
GRANT gestiaph_app TO gestiaph_api WITH INHERIT FALSE, SET TRUE;

-- 4. The owner owns the database and the public schema, so migrations can ALTER the tables they create.
ALTER DATABASE :"dbname" OWNER TO gestiaph_owner;
ALTER SCHEMA public OWNER TO gestiaph_owner;

-- 5. Platform role (M42, migrations 0117/0118): EXECUTE holder for gaos_platform_usage only. The seven global
-- kill-switch policies are TO gestiaph_app plus the platform-operator predicate (rule C conversion); no policy
-- grants this role table access. NOLOGIN. The owner gets it with INHERIT FALSE, so it must SET ROLE explicitly
-- to call the aggregate; gestiaph_app is not a member.

SELECT NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gestiaph_platform') AS platform_missing \gset
\if :platform_missing
CREATE ROLE gestiaph_platform NOLOGIN;
\endif
GRANT gestiaph_platform TO gestiaph_owner WITH INHERIT FALSE, SET TRUE;
