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
AUTH_PW="$(openssl rand -hex 24)"
export POSTGRES_AUTH_PASSWORD="$AUTH_PW"
API_PW="$(openssl rand -hex 24)"
export POSTGRES_API_PASSWORD="$API_PW"
# compose validates every service's required variables; analytics-db is not started here
export ANALYTICS_DB_PASSWORD="${ANALYTICS_DB_PASSWORD:-$(openssl rand -hex 24)}"
export ANALYTICS_APP_SECRET="${ANALYTICS_APP_SECRET:-$(openssl rand -hex 32)}"
compose=(docker compose --env-file "$ENV_FILE" --project-name "$COMPOSE_PROJECT_NAME" -f compose.yaml -f compose.test-db.yaml)
# Side services (MQTT TLS broker, NATS JetStream, SeaweedFS S3): started as disposable containers below, as the CI API job does.
MQTT_CT=""; NATS_CT=""; S3_CT=""; SVC_DIR=""
cleanup() {
  cd "$PROJECT_DIR"
  for ct in "$MQTT_CT" "$NATS_CT" "$S3_CT"; do
    if [ -n "$ct" ]; then docker rm -fv "$ct" >/dev/null 2>&1 || true; fi
  done
  "${compose[@]}" down -v --remove-orphans >&2
  if [ -n "$SVC_DIR" ]; then rm -rf "$SVC_DIR"; fi
}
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
SUPER_PW="${POSTGRES_PASSWORD:-$(envval POSTGRES_PASSWORD)}"
[ -n "$SUPER_PW" ] || { echo "POSTGRES_PASSWORD is not set (.env or environment)" >&2; exit 1; }
export SUPER SUPER_PW
SUPER_URL="$(bun -e 'const url = new URL(process.env.URL_BASE!); url.username = process.env.SUPER!; url.password = process.env.SUPER_PW!; console.log(url.toString())')"

# Side services. Each is published on loopback with a random port and per-run credentials. Generated files go in
# $SVC_DIR (removed on exit), so the tree's infra/mqtt/secrets and infra/seaweedfs/secrets are never written.
wait_port() { # $1 port, $2 container
  for _ in $(seq 60); do
    if [ "$(docker inspect -f '{{.State.Running}}' "$2" 2>/dev/null)" != "true" ]; then
      docker logs "$2" >&2 || true; echo "$2 exited before listening on $1" >&2; exit 1
    fi
    if (echo > "/dev/tcp/127.0.0.1/$1") 2>/dev/null; then return 0; fi
    sleep 1
  done
  echo "nothing listening on $1 after 60s ($2)" >&2; exit 1
}
SVC_DIR="$(mktemp -d)"
chmod 700 "$SVC_DIR"

# MQTT: TLS broker with the CI provisioning (same scripts, run from a copy so the tree's secrets stay untouched).
MQTT_PORT="${TEST_MQTT_TLS_PORT:-$(free_port)}"
MQTT_IMAGE="docker.io/library/eclipse-mosquitto@sha256:fa12172a051310efe5bcb7a6a11b77bd5faacb82cbacd7742aa758bf024fd8e4"
mqtt_dir="$SVC_DIR/mqtt"
mkdir -p "$mqtt_dir"
cp "$PROJECT_DIR/infra/mqtt/gen-tls.sh" "$PROJECT_DIR/infra/mqtt/provision-agent.sh" "$PROJECT_DIR/infra/mqtt/mosquitto.conf" "$mqtt_dir/"
bash "$mqtt_dir/gen-tls.sh" >&2
COPROPERTY_A="11111111-1111-4111-8111-111111111111"
COPROPERTY_B="22222222-2222-4222-8222-222222222222"
bash "$mqtt_dir/provision-agent.sh" agent-a "$COPROPERTY_A" > "$SVC_DIR/agent-a.txt"
bash "$mqtt_dir/provision-agent.sh" agent-b "$COPROPERTY_B" > "$SVC_DIR/agent-b.txt"
bash "$mqtt_dir/provision-agent.sh" device-a "$COPROPERTY_A" device > "$SVC_DIR/device-a.txt"
bash "$mqtt_dir/provision-agent.sh" agent-role-a "$COPROPERTY_A" agent > "$SVC_DIR/agent-role-a.txt"
bash "$mqtt_dir/provision-agent.sh" device-b "$COPROPERTY_B" device > "$SVC_DIR/device-b.txt"
mqtt_pass() { sed -n 's/^senha (exibida uma vez): //p' "$SVC_DIR/$1.txt"; }
MQTT_PASS_A="$(mqtt_pass agent-a)"; MQTT_PASS_B="$(mqtt_pass agent-b)"
MQTT_PASS_DEVICE_A="$(mqtt_pass device-a)"; MQTT_PASS_AGENT_A="$(mqtt_pass agent-role-a)"; MQTT_PASS_DEVICE_B="$(mqtt_pass device-b)"
MQTT_CT="gestiaph-test-mqtt-$$"
docker run -d --name "$MQTT_CT" -p "127.0.0.1:$MQTT_PORT:8883" \
  -v "$mqtt_dir/mosquitto.conf:/mosquitto/config/mosquitto.conf:ro" \
  -v "$mqtt_dir/secrets/passwd:/mosquitto/config/passwd:ro" \
  -v "$mqtt_dir/secrets/acl:/mosquitto/config/acl:ro" \
  -v "$mqtt_dir/secrets/tls:/mosquitto/config/tls:ro" \
  --entrypoint sh "$MQTT_IMAGE" \
  -c 'cp /mosquitto/config/tls/server.key /mosquitto/data/server.key && chmod 600 /mosquitto/data/server.key && chown mosquitto:mosquitto /mosquitto/data/server.key && exec mosquitto -c /mosquitto/config/mosquitto.conf' >/dev/null
wait_port "$MQTT_PORT" "$MQTT_CT"

# NATS JetStream: the config is rendered by the platform's own renderBrokerConfig, for the two test organizations.
NATS_PORT="${TEST_NATS_PORT:-$(free_port)}"
NATS_MON_PORT="$(free_port)"
NATS_IMAGE="docker.io/library/nats@sha256:6d7d130826bfe0aab94096ad635de3475b963b128e0a5788ba84fe9f76c51961"
NATS_PROVISIONER_PASSWORD_A="$(openssl rand -hex 24)"; NATS_PROVISIONER_PASSWORD_B="$(openssl rand -hex 24)"
NATS_RUNTIME_PASSWORD_A="$(openssl rand -hex 24)"; NATS_RUNTIME_PASSWORD_B="$(openssl rand -hex 24)"
render="$SVC_DIR/render-nats.ts"
cat > "$render" <<EOF
import { renderBrokerConfig } from "$PROJECT_DIR/apps/api/src/platform/nats/permissions.ts";
import { writeFileSync } from "node:fs";
writeFileSync(process.env.NATS_CI_CONF_PATH ?? "", renderBrokerConfig([
  { organizationId: "3f2b8c1e-9d4a-4b6e-8f10-2a7c5d9e1b30", consumers: ["platform"], runtimePassword: process.env.NATS_CI_RUNTIME_PASSWORD_A ?? "", provisionerPassword: process.env.NATS_CI_PROVISIONER_PASSWORD_A ?? "" },
  { organizationId: "7a1d0e42-6c3b-4f8a-9e21-5b4d8c2f7a91", consumers: ["platform"], runtimePassword: process.env.NATS_CI_RUNTIME_PASSWORD_B ?? "", provisionerPassword: process.env.NATS_CI_PROVISIONER_PASSWORD_B ?? "" },
]));
EOF
NATS_CI_CONF_PATH="$SVC_DIR/nats.conf" \
NATS_CI_RUNTIME_PASSWORD_A="$NATS_RUNTIME_PASSWORD_A" NATS_CI_PROVISIONER_PASSWORD_A="$NATS_PROVISIONER_PASSWORD_A" \
NATS_CI_RUNTIME_PASSWORD_B="$NATS_RUNTIME_PASSWORD_B" NATS_CI_PROVISIONER_PASSWORD_B="$NATS_PROVISIONER_PASSWORD_B" \
  bun run "$render" >&2
NATS_CT="gestiaph-test-nats-$$"
docker run -d --name "$NATS_CT" -p "127.0.0.1:$NATS_PORT:4222" -p "127.0.0.1:$NATS_MON_PORT:8222" \
  -v "$SVC_DIR/nats.conf:/etc/nats/nats.conf:ro" "$NATS_IMAGE" -c /etc/nats/nats.conf -js -m 8222 >/dev/null
wait_port "$NATS_PORT" "$NATS_CT"
for _ in $(seq 60); do
  if curl -fs "http://127.0.0.1:$NATS_MON_PORT/varz" >/dev/null 2>&1; then break; fi
  sleep 1
done
curl -fs "http://127.0.0.1:$NATS_MON_PORT/varz" >/dev/null || { echo "NATS monitor not ready" >&2; exit 1; }

# SeaweedFS S3 (the document and recording stores' S3 adapter). Same server flags as CI; the bucket is created over SigV4.
S3_PORT="${TEST_S3_PORT:-$(free_port)}"
S3_IMAGE="docker.io/chrislusf/seaweedfs@sha256:f26673b1a6c7545d8b68f70513ebe07b71d2c5d1173357039e5b679bcb5ea168"
S3_KEY="$(openssl rand -hex 16)"; S3_SECRET="$(openssl rand -hex 32)"
printf '{"identities":[{"name":"test-documents","credentials":[{"accessKey":"%s","secretKey":"%s"}],"actions":["Admin","Read","Write","List","Tagging"]}]}\n' "$S3_KEY" "$S3_SECRET" > "$SVC_DIR/s3.json"
S3_CT="gestiaph-test-s3-$$"
docker run -d --name "$S3_CT" -p "127.0.0.1:$S3_PORT:8333" \
  -e AWS_ACCESS_KEY_ID="$S3_KEY" -e AWS_SECRET_ACCESS_KEY="$S3_SECRET" \
  -v "$SVC_DIR/s3.json:/etc/seaweedfs/s3.json:ro" "$S3_IMAGE" \
  server -filer -s3 -s3.config=/etc/seaweedfs/s3.json -s3.encryptVolumeData -dir=/data -volume.max=8 >/dev/null
wait_port "$S3_PORT" "$S3_CT"
# The S3 port opens before the filer accepts writes, so retry the bucket creation until it succeeds or the check fails.
for _ in $(seq 30); do
  if curl -fsS --aws-sigv4 "aws:amz:us-east-1:s3" --user "$S3_KEY:$S3_SECRET" -X PUT -o /dev/null \
    "http://127.0.0.1:$S3_PORT/gestiaph-documents" 2>/dev/null; then break; fi
  sleep 2
done
curl -fsS --aws-sigv4 "aws:amz:us-east-1:s3" --user "$S3_KEY:$S3_SECRET" -I -o /dev/null \
  "http://127.0.0.1:$S3_PORT/gestiaph-documents" || { echo "S3 bucket gestiaph-documents not ready" >&2; exit 1; }

cd apps/api
MIGRATE_DATABASE_URL="$URL" bun run db:migrate
# Always exported here: the identity suites are skipped when TEST_AUTH_DATABASE_URL or TEST_API_DATABASE_URL is
# missing, so only this script (and CI) runs them. The same applies to the role, superuser, MQTT, NATS and S3 gates below.
DATABASE_URL="$URL" TEST_DATABASE_URL="$URL" TEST_RELAY_DATABASE_URL="$RELAY_URL" AUTH_DATABASE_URL="$AUTH_URL" TEST_AUTH_DATABASE_URL="$AUTH_URL" TEST_API_DATABASE_URL="$API_URL" \
APP_DATABASE_URL="$API_URL" TEST_SUPERUSER_DATABASE_URL="$SUPER_URL" \
MQTT_TEST_HOST=127.0.0.1 MQTT_TEST_TLS_PORT="$MQTT_PORT" MQTT_TEST_CA="$mqtt_dir/secrets/tls/ca.crt" \
MQTT_TEST_USER_A=agent-a MQTT_TEST_USER_B=agent-b MQTT_TEST_USER_DEVICE_A=device-a MQTT_TEST_USER_AGENT_A=agent-role-a MQTT_TEST_USER_DEVICE_B=device-b \
MQTT_TEST_COPROPERTY_A="$COPROPERTY_A" MQTT_TEST_COPROPERTY_B="$COPROPERTY_B" \
MQTT_TEST_PASS_A="$MQTT_PASS_A" MQTT_TEST_PASS_B="$MQTT_PASS_B" MQTT_TEST_PASS_DEVICE_A="$MQTT_PASS_DEVICE_A" \
MQTT_TEST_PASS_AGENT_A="$MQTT_PASS_AGENT_A" MQTT_TEST_PASS_DEVICE_B="$MQTT_PASS_DEVICE_B" \
NATS_PROVISION_TEST=1 NATS_TEST_URL="nats://127.0.0.1:$NATS_PORT" \
NATS_TEST_PROVISIONER_PASSWORD_A="$NATS_PROVISIONER_PASSWORD_A" NATS_TEST_PROVISIONER_PASSWORD_B="$NATS_PROVISIONER_PASSWORD_B" \
NATS_TEST_RUNTIME_PASSWORD_A="$NATS_RUNTIME_PASSWORD_A" NATS_TEST_RUNTIME_PASSWORD_B="$NATS_RUNTIME_PASSWORD_B" \
DOCUMENT_S3_ENDPOINT="http://127.0.0.1:$S3_PORT" DOCUMENT_S3_BUCKET=gestiaph-documents \
DOCUMENT_S3_ACCESS_KEY="$S3_KEY" DOCUMENT_S3_SECRET_KEY="$S3_SECRET" \
bun test "$@"
