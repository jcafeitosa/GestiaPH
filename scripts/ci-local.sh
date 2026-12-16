#!/usr/bin/env bash
# Local mirror of .github/workflows/ci.yml. Runs the same checks, in the same order.
# Postgres runs in a throwaway container on port 5433 instead of CI's 5432,
# because the dev compose stack binds 127.0.0.1:5432 on the host (CI-only credentials).
set -euo pipefail

cd "$(dirname "$0")/.."

# Guarda: com o stack gestiaph de pé, este script cria Postgres e MQTT próprios (cópias dos serviços do compose).
if [ -n "$(docker ps -q --filter label=com.docker.compose.project=gestiaph 2>/dev/null)" ] && [ "${CI_LOCAL_FORCE:-0}" != "1" ]; then
  echo "ci-local: o stack gestiaph está de pé; este script criaria Postgres e MQTT próprios. Pare com 'docker compose stop' ou rode com CI_LOCAL_FORCE=1." >&2
  exit 1
fi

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
  postgres:19 >/dev/null
for _ in $(seq 1 30); do
  docker exec "$PG_CONTAINER" pg_isready -U gestiaph -d gestiaph >/dev/null 2>&1 && break
  sleep 1
done

# Broker for Part B of mqtt-isolation.test.ts: auth required, no anonymous access. The password
# must differ from the one the test probes with, otherwise the wrong-credential case would pass.
MQTT_CONFIG="$(mktemp -d)"
docker run --rm --name "$MQTT_CONTAINER" -e PW="$MQTT_PASSWORD" -v "$MQTT_CONFIG:/mosquitto/config" public.ecr.aws/docker/library/eclipse-mosquitto@sha256:fa12172a051310efe5bcb7a6a11b77bd5faacb82cbacd7742aa758bf024fd8e4 \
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
  public.ecr.aws/docker/library/eclipse-mosquitto@sha256:fa12172a051310efe5bcb7a6a11b77bd5faacb82cbacd7742aa758bf024fd8e4 >/dev/null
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
