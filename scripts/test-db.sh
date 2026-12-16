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
# The disposable cluster gets random superuser and owner passwords: never the real ones from .env, because this
# db container now has egress (see the override below).
OWNER_PW="$(openssl rand -hex 24)"
SUPER="${POSTGRES_USER:-$(envval POSTGRES_USER)}"; SUPER="${SUPER:-gestiaph}"
DEVDB="${POSTGRES_DB:-$(envval POSTGRES_DB)}"; DEVDB="${DEVDB:-gestiaph}"

free_port() {
  bun -e 'import { createServer } from "node:net"; const server = createServer(); server.listen(0, "127.0.0.1", () => { console.log(server.address().port); server.close(); });'
}

PROJECT_DIR="$PWD"
export COMPOSE_PROJECT_NAME="gestiaph-test-$$"
export POSTGRES_PORT="${TEST_POSTGRES_PORT:-$(free_port)}"
SUPER_PW="$(openssl rand -hex 24)"
export POSTGRES_PASSWORD="$SUPER_PW"
export POSTGRES_OWNER_PASSWORD="$OWNER_PW"
RELAY_PW="$(openssl rand -hex 24)"
export POSTGRES_RELAY_PASSWORD="$RELAY_PW"
AUTH_PW="$(openssl rand -hex 24)"
export POSTGRES_AUTH_PASSWORD="$AUTH_PW"
API_PW="$(openssl rand -hex 24)"
export POSTGRES_API_PASSWORD="$API_PW"
# compose validates every service's required variables; analytics-db is not started here
export ANALYTICS_DB_PASSWORD="${ANALYTICS_DB_PASSWORD:-$(openssl rand -hex 24)}"
export ANALYTICS_APP_SECRET="${ANALYTICS_APP_SECRET:-$(openssl rand -hex 32)}"
# compose.yaml keeps `db` on the `backend` network, which is `internal: true` (#365, #976): an internal network
# never publishes ports, so 127.0.0.1:$POSTGRES_PORT would be refused. This override exists only for this
# disposable project: it lives in a temp dir (not in the repo) and attaches only `db` to a non-internal
# `testhost` network. dev/prod compose.yaml is unchanged. See docs/ops/runbook-qa-runner.md.
OVERRIDE_DIR="$(mktemp -d)"
OVERRIDE="$OVERRIDE_DIR/compose.test-db.yaml"
cat > "$OVERRIDE" <<'YAML'
services:
  db:
    networks:
      backend: {}
      testhost: {}
networks:
  testhost:
    driver: bridge
YAML
compose=(docker compose -f compose.yaml -f "$OVERRIDE" --env-file "$ENV_FILE" --project-name "$COMPOSE_PROJECT_NAME")
cleanup() { cd "$PROJECT_DIR"; "${compose[@]}" down -v --remove-orphans >&2; rm -rf "$OVERRIDE_DIR"; }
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
export URL_BASE OWNER_PW RELAY_PW AUTH_PW API_PW
URL="$(bun -e 'const url = new URL(process.env.URL_BASE!); url.username = "gestiaph_owner"; url.password = process.env.OWNER_PW!; console.log(url.toString())')"
RELAY_URL="$(bun -e 'const url = new URL(process.env.URL_BASE!); url.username = "gestiaph_relay"; url.password = process.env.RELAY_PW!; console.log(url.toString())')"
AUTH_URL="$(bun -e 'const url = new URL(process.env.URL_BASE!); url.username = "gestiaph_auth"; url.password = process.env.AUTH_PW!; console.log(url.toString())')"
API_URL="$(bun -e 'const url = new URL(process.env.URL_BASE!); url.username = "gestiaph_api"; url.password = process.env.API_PW!; console.log(url.toString())')"
cd apps/api
MIGRATE_DATABASE_URL="$URL" bun run db:migrate
# Always exported here: the identity suites are skipped when TEST_AUTH_DATABASE_URL or TEST_API_DATABASE_URL is
# missing, so only this script (and CI) runs them.
DATABASE_URL="$URL" TEST_DATABASE_URL="$URL" TEST_RELAY_DATABASE_URL="$RELAY_URL" AUTH_DATABASE_URL="$AUTH_URL" TEST_AUTH_DATABASE_URL="$AUTH_URL" TEST_API_DATABASE_URL="$API_URL" bun test "$@"
