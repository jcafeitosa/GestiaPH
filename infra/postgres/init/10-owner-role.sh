#!/bin/sh
# Creates the non-superuser table owner the API connects as (G-TENANT, FORCE RLS). A superuser bypasses RLS even when a
# table is FORCEd, so dev must not connect as POSTGRES_USER. Runs once, on an empty data directory.
set -eu
: "${POSTGRES_OWNER_PASSWORD:?set POSTGRES_OWNER_PASSWORD}"
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<EOSQL
CREATE ROLE gestiaph_owner LOGIN NOSUPERUSER NOBYPASSRLS CREATEROLE PASSWORD '$POSTGRES_OWNER_PASSWORD';
ALTER DATABASE "$POSTGRES_DB" OWNER TO gestiaph_owner;
EOSQL
