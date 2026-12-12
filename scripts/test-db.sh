#!/usr/bin/env bash
# Runs API tests against a disposable Compose Postgres cluster and the dedicated `gestiaph_test` database.
# The disposable cluster gets its own test relay role; no shared cluster role is modified.
# Usage: scripts/test-db.sh [bun test args...]
set -euo pipefail
cd "$(dirname "$0")/.."

ENV_FILE=.env
if [ ! -f "$ENV_FILE" ]; then
  COMMON_DIR="$(git rev-parse --git-common-dir)"
  ENV_FILE="$(cd "$COMMON_DIR/.." && pwd)/.env"
fi
[ -f "$ENV_FILE" ] || { echo "Compose env file not found (.env)" >&2; exit 1; }

envval() { grep -E "^$1=" "$ENV_FILE" 2>/dev/null | head -1 | cut -d= -f2- || true; }
OWNER_PW="${POSTGRES_OWNER_PASSWORD:-$(envval POSTGRES_OWNER_PASSWORD)}"
SUPER="${POSTGRES_USER:-$(envval POSTGRES_USER)}"; SUPER="${SUPER:-gestiaph}"
DEVDB="${POSTGRES_DB:-$(envval POSTGRES_DB)}"; DEVDB="${DEVDB:-gestiaph}"
[ -n "$OWNER_PW" ] || { echo "POSTGRES_OWNER_PASSWORD is not set (.env or environment)" >&2; exit 1; }

free_port() {
  bun -e 'import { createServer } from "node:net"; const server = createServer(); server.listen(0, "127.0.0.1", () => { console.log(server.address().port); server.close(); });'
}

PROJECT_DIR="$PWD"
export COMPOSE_PROJECT_NAME="gestiaph-test-$$"
export POSTGRES_PORT="${TEST_POSTGRES_PORT:-$(free_port)}"
RELAY_PW="$(openssl rand -hex 24)"
export POSTGRES_RELAY_PASSWORD="$RELAY_PW"
compose=(docker compose --env-file "$ENV_FILE" --project-name "$COMPOSE_PROJECT_NAME")
cleanup() { cd "$PROJECT_DIR"; "${compose[@]}" down -v --remove-orphans >&2; }
trap cleanup EXIT

"${compose[@]}" up -d --wait db >&2
DB_CONTAINER="$("${compose[@]}" ps -q db)"
[ -n "$DB_CONTAINER" ] || { echo "Compose did not resolve the disposable db container" >&2; exit 1; }
dbpsql() { docker exec -i "$DB_CONTAINER" psql "$@"; }
exists=$(dbpsql -U "$SUPER" -d "$DEVDB" -tAc "SELECT 1 FROM pg_database WHERE datname='gestiaph_test'")
if [ "$exists" != "1" ]; then
  dbpsql -U "$SUPER" -d "$DEVDB" -c 'CREATE DATABASE gestiaph_test OWNER gestiaph_owner' >&2
fi

URL_BASE="postgres://127.0.0.1:${POSTGRES_PORT}/gestiaph_test"
export URL_BASE OWNER_PW RELAY_PW
URL="$(bun -e 'const url = new URL(process.env.URL_BASE!); url.username = "gestiaph_owner"; url.password = process.env.OWNER_PW!; console.log(url.toString())')"
RELAY_URL="$(bun -e 'const url = new URL(process.env.URL_BASE!); url.username = "gestiaph_relay"; url.password = process.env.RELAY_PW!; console.log(url.toString())')"
cd apps/api
MIGRATE_DATABASE_URL="$URL" bun run db:migrate
DATABASE_URL="$URL" TEST_DATABASE_URL="$URL" TEST_RELAY_DATABASE_URL="$RELAY_URL" bun test "$@"
