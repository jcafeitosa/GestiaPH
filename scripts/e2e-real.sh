#!/usr/bin/env bash
# Runs the real-backend E2E: migrates and seeds a scratch database, starts the API and the web dev server, then runs
# playwright.real.config.ts. Needs DATABASE_URL (owner role, non-superuser; the database name must end in _e2e, _scratch
# or _qa, or set E2E_REAL_ALLOW_DB=1), SEED_DEV_PASSWORD, BETTER_AUTH_SECRET and PLAYWRIGHT_CHROMIUM_PATH.
set -euo pipefail
: "${DATABASE_URL:?owner DATABASE_URL required}"
: "${SEED_DEV_PASSWORD:?seed password (>= 12 chars) required}"
: "${BETTER_AUTH_SECRET:?required}"

db_name="$(python3 -c 'import sys,urllib.parse as u; print(u.urlsplit(sys.argv[1]).path.lstrip("/"))' "$DATABASE_URL")"
if [[ ! "$db_name" =~ _(e2e|scratch|qa)$ && "${E2E_REAL_ALLOW_DB:-0}" != "1" ]]; then
  echo "e2e-real: refusing database \"$db_name\": use a *_e2e, *_scratch or *_qa database (or E2E_REAL_ALLOW_DB=1)" >&2
  exit 1
fi
for port in 3000 5173; do
  if curl -s --max-time 2 -o /dev/null "http://localhost:$port/"; then
    echo "e2e-real: port $port is already in use; stop that server first (a stale one would answer the tests)" >&2
    exit 1
  fi
done

export NODE_ENV=development APP_ENV=development PORT=3000
export MIGRATE_DATABASE_URL="${MIGRATE_DATABASE_URL:-$DATABASE_URL}"
export WEB_ORIGIN=http://localhost:5173 BETTER_AUTH_URL=http://localhost:5173 API_PUBLIC_URL=http://localhost:3000
export PUBLIC_SITE_URL=http://localhost:4321 PUBLIC_APP_URL=http://localhost:5173
export VENDOR_BID_SEAL_ALLOW_DEV_KEY=1
export E2E_REAL_PASSWORD="$SEED_DEV_PASSWORD"

root="$(cd "$(dirname "$0")/.." && pwd)"
api_pid=""; web_pid=""
cleanup() {
  [[ -n "$api_pid" ]] && kill -TERM "$api_pid" 2>/dev/null || true
  [[ -n "$web_pid" ]] && kill -TERM "$web_pid" 2>/dev/null || true
  wait 2>/dev/null || true
}
trap cleanup EXIT INT TERM

(cd "$root/apps/api" && bun run db:migrate && bun run seed >/dev/null)
(cd "$root/apps/api" && exec bun run src/index.ts) & api_pid=$!
(cd "$root/apps/web" && exec bun run dev -- --host localhost --port 5173 --strictPort) & web_pid=$!

ready=0
for _ in $(seq 1 90); do
  kill -0 "$api_pid" 2>/dev/null || { echo "e2e-real: the API exited during boot" >&2; exit 1; }
  kill -0 "$web_pid" 2>/dev/null || { echo "e2e-real: the web server exited during boot" >&2; exit 1; }
  if curl -sf --max-time 2 http://localhost:3000/health >/dev/null && curl -sf --max-time 2 http://localhost:5173/entrar >/dev/null; then
    ready=1; break
  fi
  sleep 1
done
[[ "$ready" == "1" ]] || { echo "e2e-real: API or web not ready after 90 s" >&2; exit 1; }

cd "$root" && bunx playwright test -c playwright.real.config.ts --trace off "$@"
