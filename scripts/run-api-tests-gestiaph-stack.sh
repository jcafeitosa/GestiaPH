#!/usr/bin/env bash
# Roda a suíte completa da API contra os serviços padrão do compose do GestiaPH no OrbStack (db, mqtt, nats, s3).
# Cria só o banco gestiaph_test no db padrão. Senhas vêm do .env (via variáveis), nunca literais.
# Origem: validado 2026-12-17 com 7163 pass, 0 fail, 0 skip.
# Roda a suíte completa da API contra os serviços padrão do stack gestiaph (OrbStack): db, mqtt (TLS), nats (profile agents) e seaweedfs.
# ficaram em scratch/mqtt-prov. As senhas de NATS estão em scratch/nats-prov/pw.txt. Nada disso é impresso.
set -euo pipefail
REPO=/Users/jcafeitosa/orca/projects/GestiaPH
S=/private/tmp/claude-501/s/544903472764/scratchpad
RUN_IMG=3aa040e5445e
COA=11111111-1111-4111-8111-111111111111
COB=22222222-2222-4222-8222-222222222222
ev(){ grep -E "^$1=" "$REPO/.env" | head -1 | cut -d= -f2-; }
pw(){ sed -n 's/^senha (exibida uma vez): //p' "$1"; }
MQ_PA=$(pw "$S/mqtt-prov/a.txt"); MQ_PB=$(pw "$S/mqtt-prov/b.txt"); MQ_PDA=$(pw "$S/mqtt-prov/da.txt"); MQ_PAA=$(pw "$S/mqtt-prov/aa.txt"); MQ_PDB=$(pw "$S/mqtt-prov/db.txt")
NA_RP=$(sed -n 1p "$S/nats-prov/pw.txt"); NA_PP=$(sed -n 2p "$S/nats-prov/pw.txt"); NB_RP=$(sed -n 3p "$S/nats-prov/pw.txt"); NB_PP=$(sed -n 4p "$S/nats-prov/pw.txt")
S3_AK=$(ev RECORDING_S3_ACCESS_KEY); S3_SK=$(ev RECORDING_S3_SECRET_KEY); S3_BK=$(ev RECORDING_S3_BUCKET)
OWN=$(ev POSTGRES_OWNER_PASSWORD); API=$(ev POSTGRES_API_PASSWORD); REL=$(ev POSTGRES_RELAY_PASSWORD); AUTH=$(ev POSTGRES_AUTH_PASSWORD); SUP=$(ev POSTGRES_PASSWORD)
DBC=gestiaph-db-1
# S3 (SeaweedFS) responde na porta 8333 pelo IP do network gestiaph_backend, não pelo network gestiaph_edge.
S3_IP=$(docker inspect gestiaph-seaweedfs-1 --format '{{with index .NetworkSettings.Networks "gestiaph_backend"}}{{.IPAddress}}{{end}}')
DB="db:5432/gestiaph_test"

echo "== banco de teste no db padrão"
docker exec -i -e PGPASSWORD="$SUP" "$DBC" psql -U gestiaph -d gestiaph -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS gestiaph_test WITH (FORCE);" -c "CREATE DATABASE gestiaph_test OWNER gestiaph_owner;" >/dev/null
echo "== migração"
docker run --rm --network gestiaph_backend -v "$REPO:/repo" -w /repo/apps/api -e MIGRATE_DATABASE_URL="postgres://gestiaph_owner:$OWN@$DB" "$RUN_IMG" bun run db:migrate > "$S/std-migrate.log" 2>&1 || { echo "migrate_failed"; tail -4 "$S/std-migrate.log"; exit 1; }
echo "migrated"
echo "== suíte completa"
CID=$(docker create --network gestiaph_edge -v "$REPO:/repo" -v "$REPO/infra/mqtt/secrets/tls/ca.crt:/ca/ca.crt:ro" -w /repo/apps/api \
  -e NODE_ENV=test \
  -e DATABASE_URL="postgres://gestiaph_owner:$OWN@$DB" -e TEST_DATABASE_URL="postgres://gestiaph_owner:$OWN@$DB" \
  -e TEST_RELAY_DATABASE_URL="postgres://gestiaph_relay:$REL@$DB" \
  -e AUTH_DATABASE_URL="postgres://gestiaph_auth:$AUTH@$DB" -e TEST_AUTH_DATABASE_URL="postgres://gestiaph_auth:$AUTH@$DB" \
  -e TEST_API_DATABASE_URL="postgres://gestiaph_api:$API@$DB" -e APP_DATABASE_URL="postgres://gestiaph_api:$API@$DB" \
  -e TEST_SUPERUSER_DATABASE_URL="postgres://gestiaph:$SUP@$DB" \
  -e REQUIRE_DB=1 -e REQUIRE_SUPERUSER_DB=1 -e REQUIRE_MQTT=1 \
  -e MQTT_TEST_HOST=mqtt -e MQTT_TEST_TLS_PORT=8883 -e MQTT_TEST_CA=/ca/ca.crt \
  -e MQTT_TEST_USER_A=mt-agent-a -e MQTT_TEST_PASS_A="$MQ_PA" -e MQTT_TEST_USER_B=mt-agent-b -e MQTT_TEST_PASS_B="$MQ_PB" \
  -e MQTT_TEST_COPROPERTY_A="$COA" -e MQTT_TEST_COPROPERTY_B="$COB" \
  -e MQTT_TEST_USER_DEVICE_A=mt-device-a -e MQTT_TEST_PASS_DEVICE_A="$MQ_PDA" \
  -e MQTT_TEST_USER_AGENT_A=mt-agent-role-a -e MQTT_TEST_PASS_AGENT_A="$MQ_PAA" \
  -e MQTT_TEST_USER_DEVICE_B=mt-device-b -e MQTT_TEST_PASS_DEVICE_B="$MQ_PDB" \
  -e NATS_PROVISION_TEST=1 -e NATS_TEST_URL=nats://nats:4222 \
  -e NATS_TEST_PROVISIONER_PASSWORD_A="$NA_PP" -e NATS_TEST_PROVISIONER_PASSWORD_B="$NB_PP" \
  -e NATS_TEST_RUNTIME_PASSWORD_A="$NA_RP" -e NATS_TEST_RUNTIME_PASSWORD_B="$NB_RP" \
  -e DOCUMENT_S3_ENDPOINT="http://$S3_IP:8333" -e DOCUMENT_S3_ACCESS_KEY="$S3_AK" -e DOCUMENT_S3_SECRET_KEY="$S3_SK" \
  -e RECORDING_S3_ENDPOINT="http://$S3_IP:8333" -e RECORDING_S3_ACCESS_KEY="$S3_AK" -e RECORDING_S3_SECRET_KEY="$S3_SK" -e RECORDING_S3_BUCKET="$S3_BK" -e RECORDING_S3_REGION=us-east-1 \
  -e DOCUMENT_S3_BUCKET="$S3_BK" -e DOCUMENT_S3_REGION=us-east-1 \
  "$RUN_IMG" bash -c 'exec bun --preload ./test/preload.ts test')
docker network connect gestiaph_backend "$CID"
docker start -a "$CID" > "$S/std-suite.log" 2>&1 || true
docker rm "$CID" >/dev/null 2>&1 || true
tr -d '\r' < "$S/std-suite.log" | grep -E "^ [0-9]+ (pass|fail|skip)|Ran [0-9]+ tests" | tail -4
echo "log=$S/std-suite.log"
