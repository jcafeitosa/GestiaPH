#!/usr/bin/env bash
# Runs the API test suite against a dedicated `gestiaph_test` database in the compose Postgres (OrbStack/Docker).
# bun test never reads DATABASE_URL (see apps/api/src/db/client.ts), so the development database is never touched.
# Usage: scripts/test-db.sh [bun test args...]   e.g. scripts/test-db.sh src/modules/procurement
set -euo pipefail
cd "$(dirname "$0")/.."

# Fixed project name: a git worktree has another directory name, and compose would start a second stack instead of
# reusing the running one.
export COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-gestiaph}"

# Read only the keys we need from .env; never echo them.
# A git worktree has no .env of its own: fall back to the main checkout's.
ENV_FILE=.env
[ -f "$ENV_FILE" ] || ENV_FILE="$(git rev-parse --git-common-dir)/../.env"
envval() { grep -E "^$1=" "$ENV_FILE" 2>/dev/null | head -1 | cut -d= -f2- || true; }
OWNER_PW="${POSTGRES_OWNER_PASSWORD:-$(envval POSTGRES_OWNER_PASSWORD)}"
SUPER="${POSTGRES_USER:-$(envval POSTGRES_USER)}"; SUPER="${SUPER:-gestiaph}"
DEVDB="${POSTGRES_DB:-$(envval POSTGRES_DB)}"; DEVDB="${DEVDB:-gestiaph}"
[ -n "$OWNER_PW" ] || { echo "POSTGRES_OWNER_PASSWORD is not set (.env or environment)" >&2; exit 1; }

# Talk to the running container directly (compose interpolation needs the main checkout's .env, which a worktree lacks).
DB_CONTAINER="${TEST_DB_CONTAINER:-gestiaph-db-1}"
if ! docker ps --format '{{.Names}}' | grep -qx "$DB_CONTAINER"; then docker compose up -d --wait db >&2; fi
dbpsql() { docker exec -i "$DB_CONTAINER" psql "$@"; }
exists=$(dbpsql -U "$SUPER" -d "$DEVDB" -tAc "SELECT 1 FROM pg_database WHERE datname='gestiaph_test'")
if [ "$exists" != "1" ]; then
  dbpsql -U "$SUPER" -d "$DEVDB" -c 'CREATE DATABASE gestiaph_test OWNER gestiaph_owner' >&2
fi

# The relay role (read-only on the pending list) cannot log in until it has a password. If .env defines
# POSTGRES_RELAY_PASSWORD the dev stack owns it and we use it as is; otherwise a throwaway one is set per run
# (the role is unused by the dev stack in that case).
RELAY_PW="${POSTGRES_RELAY_PASSWORD:-$(envval POSTGRES_RELAY_PASSWORD)}"
if [ -z "$RELAY_PW" ]; then
  RELAY_PW="$(openssl rand -hex 24)"
  printf "ALTER ROLE gestiaph_relay LOGIN PASSWORD '%s';\n" "$RELAY_PW" | dbpsql -U "$SUPER" -d "$DEVDB" -v ON_ERROR_STOP=1 >/dev/null
fi

URL="postgres://gestiaph_owner:${OWNER_PW}@127.0.0.1:5432/gestiaph_test"
cd apps/api
MIGRATE_DATABASE_URL="$URL" bun run db:migrate
DATABASE_URL="$URL" TEST_DATABASE_URL="$URL" \
  TEST_RELAY_DATABASE_URL="postgres://gestiaph_relay:${RELAY_PW}@127.0.0.1:5432/gestiaph_test" bun test "$@"
