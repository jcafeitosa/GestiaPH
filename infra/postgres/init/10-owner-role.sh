#!/bin/sh
# Runs once, on an empty data directory (docker-entrypoint-initdb.d). Creates the non-superuser table owner the API
# connects as, through the shared bootstrap SQL. A superuser bypasses RLS even under FORCE, so dev and CI must not
# connect as POSTGRES_USER after this point. Migrations run as gestiaph_owner.
set -eu
: "${POSTGRES_OWNER_PASSWORD:?set POSTGRES_OWNER_PASSWORD}"
: "${POSTGRES_API_PASSWORD:?set POSTGRES_API_PASSWORD}"
psql -v ON_ERROR_STOP=1 -v owner_password="$POSTGRES_OWNER_PASSWORD" -v api_password="$POSTGRES_API_PASSWORD" \
  --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -f /opt/gestiaph/sql/owner-bootstrap.sql
