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

# Porta livre nas duas famílias: o publish é 127.0.0.1 e [::1] com a mesma porta. Escolhe pela IPv4 e confere a IPv6.
free_port() {
  bun -e 'import { createServer } from "node:net"; const listenOn = (host, port) => new Promise((resolve, reject) => { const server = createServer(); server.once("error", reject); server.listen(port, host, () => { const found = server.address().port; server.close(() => resolve(found)); }); });
    (async () => { for (let attempt = 0; attempt < 20; attempt++) { const port = await listenOn("127.0.0.1", 0); try { await listenOn("::1", port); console.log(port); return; } catch { /* porta ocupada em ::1: tenta outra */ } } throw new Error("sem porta livre em 127.0.0.1 e [::1]"); })();'
}

PROJECT_DIR="$PWD"
export COMPOSE_PROJECT_NAME="gestiaph-test-$$"
# Falha explícita: sem porta livre em 127.0.0.1 e [::1] o script para (o publish [::1] exige ::1 no host).
if [ -n "${TEST_POSTGRES_PORT:-}" ]; then POSTGRES_PORT_CHOSEN="$TEST_POSTGRES_PORT"; else
  POSTGRES_PORT_CHOSEN="$(free_port)" || { echo "error: sem porta livre em 127.0.0.1 e [::1]; o host precisa de ::1" >&2; exit 1; }
fi
export POSTGRES_PORT="$POSTGRES_PORT_CHOSEN"
RELAY_PW="$(openssl rand -hex 24)"
export POSTGRES_RELAY_PASSWORD="$RELAY_PW"
AUTH_PW="$(openssl rand -hex 24)"
export POSTGRES_AUTH_PASSWORD="$AUTH_PW"
API_PW="$(openssl rand -hex 24)"
export POSTGRES_API_PASSWORD="$API_PW"
# compose validates every service's required variables; analytics-db is not started here
export ANALYTICS_DB_PASSWORD="${ANALYTICS_DB_PASSWORD:-$(openssl rand -hex 24)}"
export ANALYTICS_APP_SECRET="${ANALYTICS_APP_SECRET:-$(openssl rand -hex 32)}"
# compose.test-db.yaml: o db de teste também entra na rede edge, não interna, para publicar a porta no host.
# Em rede internal: true o Docker descarta a publicação de porta (ver o comentário no arquivo do override).
compose=(docker compose -f compose.yaml -f compose.test-db.yaml --env-file "$ENV_FILE" --project-name "$COMPOSE_PROJECT_NAME")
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

URL_BASE="postgres://127.0.0.1:${POSTGRES_PORT}/gestiaph_test"  # família IPv4; este script não prova a família IPv6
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
