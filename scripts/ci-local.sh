#!/usr/bin/env bash
# Local mirror of .github/workflows/ci.yml. Runs the same checks, in the same order.
# Postgres runs in a throwaway container on port 5433 instead of CI's 5432,
# because the dev compose stack binds 127.0.0.1:5432 on the host (CI-only credentials).
set -euo pipefail

cd "$(dirname "$0")/.."

PG_CONTAINER="gestiaph-ci-local"
PG_PORT=5433
PG_PASSWORD="$(openssl rand -hex 16)"
DATABASE_URL="postgres://gestiaph:${PG_PASSWORD}@127.0.0.1:${PG_PORT}/gestiaph"

# MQTT mirrors Postgres: the dev compose stack binds 127.0.0.1:1883, so the throwaway
# broker listens on 1885. Part B of mqtt-isolation.test.ts needs a live broker.
MQTT_CONTAINER="gestiaph-ci-local-mqtt"
MQTT_PORT=1885
MQTT_PASSWORD="$(openssl rand -hex 16)"

cleanup() {
  docker rm -f "$PG_CONTAINER" "$MQTT_CONTAINER" >/dev/null 2>&1 || true
}
trap cleanup EXIT

step() { printf '\n==> %s\n' "$1"; }

step "Repo + Graphify"
test -f AGENTS.md
test -f README.md
test -f compose.yaml
test -d .ok
test -d .graphify
test -f renovate.json5
bun install --frozen-lockfile
bun run graphify:check

step "API tests"
bun install --frozen-lockfile --ignore-scripts
(cd apps/api && env -u DATABASE_URL bun test)

step "Contracts tests"
bun run test:contracts

step "Web typecheck"
bun run typecheck:web

step "Tenant RLS (Postgres)"
cleanup
docker run -d --name "$PG_CONTAINER" \
  -e POSTGRES_USER=gestiaph \
  -e POSTGRES_PASSWORD="$PG_PASSWORD" \
  -e POSTGRES_DB=gestiaph \
  -p "127.0.0.1:${PG_PORT}:5432" \
  postgres:19@sha256:4ea94de574c17f0372722806c949757050fbb1cd7648410fe45d6bba275cc00e >/dev/null
for _ in $(seq 1 30); do
  docker exec "$PG_CONTAINER" pg_isready -U gestiaph -d gestiaph >/dev/null 2>&1 && break
  sleep 1
done

# Mirror CI (tenant-rls job): migrations and tests run as the non-superuser
# owner. A superuser bypasses RLS even under FORCE, so testing as `gestiaph`
# would not exercise the policies.
owner_pass="$(openssl rand -hex 24)"
api_pass="$(openssl rand -hex 24)"
relay_pass="$(openssl rand -hex 24)"
auth_pass="$(openssl rand -hex 24)"
{
  printf "\\set owner_password '%s'\n" "$owner_pass"
  printf "\\set api_password '%s'\n" "$api_pass"
  printf "\\set relay_password '%s'\n" "$relay_pass"
  printf "\\set auth_password '%s'\n" "$auth_pass"
  cat infra/postgres/sql/owner-bootstrap.sql
} | docker exec -i "$PG_CONTAINER" psql -U gestiaph -d gestiaph -v ON_ERROR_STOP=1 >/dev/null
DATABASE_URL="postgres://gestiaph_owner:${owner_pass}@127.0.0.1:${PG_PORT}/gestiaph"
TEST_DATABASE_URL="$DATABASE_URL"
TEST_RELAY_DATABASE_URL="postgres://gestiaph_relay:${relay_pass}@127.0.0.1:${PG_PORT}/gestiaph"
AUTH_DATABASE_URL="postgres://gestiaph_auth:${auth_pass}@127.0.0.1:${PG_PORT}/gestiaph"
TEST_AUTH_DATABASE_URL="$AUTH_DATABASE_URL"
TEST_API_DATABASE_URL="postgres://gestiaph_api:${api_pass}@127.0.0.1:${PG_PORT}/gestiaph"
APP_DATABASE_URL="$TEST_API_DATABASE_URL"
export DATABASE_URL TEST_DATABASE_URL TEST_RELAY_DATABASE_URL AUTH_DATABASE_URL \
  TEST_AUTH_DATABASE_URL TEST_API_DATABASE_URL APP_DATABASE_URL

# Broker for Part B of mqtt-isolation.test.ts: auth required, no anonymous access. The password
# must differ from the one the test probes with, otherwise the wrong-credential case would pass.
MQTT_CONFIG="$(mktemp -d)"
docker run --rm --name "$MQTT_CONTAINER" -e PW="$MQTT_PASSWORD" -v "$MQTT_CONFIG:/mosquitto/config" eclipse-mosquitto:2@sha256:fa12172a051310efe5bcb7a6a11b77bd5faacb82cbacd7742aa758bf024fd8e4 \
  sh -c 'mosquitto_passwd -c -b /mosquitto/config/passwd isolation-probe-nobody "$PW" && chmod 0644 /mosquitto/config/passwd' >/dev/null
cat > "$MQTT_CONFIG/mosquitto.conf" <<EOF
listener $MQTT_PORT
allow_anonymous false
password_file /mosquitto/config/passwd
acl_file /mosquitto/config/acl
persistence false
log_dest stdout
EOF
printf 'topic read gestiaph/#\ntopic write gestiaph/#\n' > "$MQTT_CONFIG/acl"
docker run -d --name "$MQTT_CONTAINER" \
  -v "$MQTT_CONFIG:/mosquitto/config" \
  -p "127.0.0.1:${MQTT_PORT}:${MQTT_PORT}" \
  eclipse-mosquitto:2@sha256:fa12172a051310efe5bcb7a6a11b77bd5faacb82cbacd7742aa758bf024fd8e4 >/dev/null
# Probe the listener itself: a rejected config exits the container, so the port never opens.
for _ in $(seq 1 30); do
  nc -w 2 -z 127.0.0.1 "$MQTT_PORT" >/dev/null 2>&1 && break
  sleep 1
done
if ! nc -w 2 -z 127.0.0.1 "$MQTT_PORT" >/dev/null 2>&1; then
  echo "MQTT broker did not open port ${MQTT_PORT}" >&2
  docker logs "$MQTT_CONTAINER" >&2 || true
  exit 1
fi
rm -rf "$MQTT_CONFIG"

(cd apps/api && MIGRATE_DATABASE_URL="$DATABASE_URL" bun run db:migrate \
  && DATABASE_URL="$DATABASE_URL" TEST_DATABASE_URL="$DATABASE_URL" MQTT_TEST_HOST=127.0.0.1 MQTT_TEST_PORT="$MQTT_PORT" bun test)

step "Docker build"
# Build-only interpolation values (#669): generated per run, never a literal in the script and never used at runtime.
build_secret="$(openssl rand -hex 32)"
POSTGRES_PASSWORD="$PG_PASSWORD" BETTER_AUTH_SECRET="$build_secret" WOMPI_ENV=sandbox docker compose build

printf '\nci:local OK\n'
