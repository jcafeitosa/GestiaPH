#!/usr/bin/env bash
# Runs the real-backend E2E: migrates and seeds a scratch database, starts the API and the web dev server, then runs
# playwright.real.config.ts. Needs DATABASE_URL (owner role, non-superuser), SEED_DEV_PASSWORD, BETTER_AUTH_SECRET
# and PLAYWRIGHT_CHROMIUM_PATH. Clears the auth rate_limit table first so repeated runs are not refused (429).
set -euo pipefail
: "${DATABASE_URL:?owner DATABASE_URL required}"
: "${SEED_DEV_PASSWORD:?seed password (>= 12 chars) required}"
: "${BETTER_AUTH_SECRET:?required}"
export NODE_ENV=development APP_ENV=development PORT=3000
export MIGRATE_DATABASE_URL="${MIGRATE_DATABASE_URL:-$DATABASE_URL}"
export WEB_ORIGIN=http://localhost:5173 BETTER_AUTH_URL=http://localhost:5173 API_PUBLIC_URL=http://localhost:3000
export PUBLIC_SITE_URL=http://localhost:4321 PUBLIC_APP_URL=http://localhost:5173
export VENDOR_BID_SEAL_ALLOW_DEV_KEY=1
export E2E_REAL_PASSWORD="$SEED_DEV_PASSWORD"

root="$(cd "$(dirname "$0")/.." && pwd)"
(cd "$root/apps/api" && bun run db:migrate && bun run seed >/dev/null)
(cd "$root/apps/api" && bun run src/index.ts) & api_pid=$!
(cd "$root/apps/web" && bun run dev -- --host localhost --port 5173 --strictPort) & web_pid=$!
trap 'kill $api_pid $web_pid 2>/dev/null || true' EXIT

for _ in $(seq 1 90); do curl -sf http://localhost:3000/health >/dev/null && curl -sf http://localhost:5173/entrar >/dev/null && break; sleep 1; done
curl -sf http://localhost:3000/health >/dev/null || { echo "e2e-real: API did not become healthy on :3000" >&2; exit 1; }
curl -sf http://localhost:5173/entrar >/dev/null || { echo "e2e-real: web did not come up on :5173" >&2; exit 1; }
psql "$DATABASE_URL" -c "delete from rate_limit" >/dev/null 2>&1 || true
cd "$root" && bunx playwright test -c playwright.real.config.ts --trace off "$@"
