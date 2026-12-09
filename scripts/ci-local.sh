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

cleanup() {
  docker rm -f "$PG_CONTAINER" >/dev/null 2>&1 || true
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
(cd apps/api && DATABASE_URL="$DATABASE_URL" bun run db:migrate && DATABASE_URL="$DATABASE_URL" TEST_DATABASE_URL="$DATABASE_URL" bun test)

step "Docker build"
POSTGRES_PASSWORD="$PG_PASSWORD" BETTER_AUTH_SECRET=ci-build-only-not-a-secret WOMPI_ENV=sandbox docker compose build

printf '\nci:local OK\n'
