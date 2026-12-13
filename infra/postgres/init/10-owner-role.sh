#!/bin/sh
# Runs once, on an empty data directory (docker-entrypoint-initdb.d). Creates the non-superuser table owner the API
# connects as, through the shared bootstrap SQL. A superuser bypasses RLS even under FORCE, so dev and CI must not
# connect as POSTGRES_USER after this point. Migrations run as gestiaph_owner.
set -eu
: "${POSTGRES_OWNER_PASSWORD:?set POSTGRES_OWNER_PASSWORD}"
: "${POSTGRES_API_PASSWORD:?set POSTGRES_API_PASSWORD}"
# The relay password is optional: without it gestiaph_relay stays NOLOGIN and the relay cannot list tenants.
RELAY_ARG=""
if [ -n "${POSTGRES_RELAY_PASSWORD:-}" ]; then RELAY_ARG="-v relay_password=$POSTGRES_RELAY_PASSWORD"; fi
# The auth password is optional too: without it gestiaph_auth stays NOLOGIN and no auth connection can authenticate.
AUTH_ARG=""
if [ -n "${POSTGRES_AUTH_PASSWORD:-}" ]; then AUTH_ARG="-v auth_password=$POSTGRES_AUTH_PASSWORD"; fi
# shellcheck disable=SC2086
psql -v ON_ERROR_STOP=1 -v owner_password="$POSTGRES_OWNER_PASSWORD" -v api_password="$POSTGRES_API_PASSWORD" $RELAY_ARG $AUTH_ARG \
  --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -f /opt/gestiaph/sql/owner-bootstrap.sql
