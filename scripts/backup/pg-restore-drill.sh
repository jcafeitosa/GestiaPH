#!/usr/bin/env bash
# Restore drill: restores the newest backup into an ephemeral Postgres container, verifies it against the manifest
# written by pg-backup.sh, and records the result as JSON. Exits 0 only if every check passes.
#
# Isolation:
#   - Never connects to the compose `db` service, to gestiaph_db-data, or to the origin database.
#   - The container has a unique name, no published port, and only an anonymous volume. `docker rm -v` removes
#     anonymous volumes only, so a named volume cannot be deleted by this script.
#   - The container is removed on exit, success or failure.
#
# Checks (all against the manifest of the dump):
#   1. sha256 of the dump matches its .sha256 file
#   2. the restored fingerprint (scripts/backup/fingerprint.sql) equals the origin fingerprint in the manifest:
#      public table count, key table name and row count, tenant tables, and tenant tables with FORCE RLS
#   3. every tenant table of the restored database has relforcerowsecurity = true
#
# Environment:
#   BACKUP_DIR        directory with the backups (default: <repo>/backups)
#   BACKUP_FILE       optional: a specific .dump to restore (default: the newest gestiaph-*.dump)
#   DRILL_IMAGE       server image for the ephemeral instance (default: postgres:19, same major as the origin)
#   DRILL_REPORT_DIR  where the JSON report is written (default: $BACKUP_DIR/drills)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SCRIPT_DIR="$ROOT/scripts/backup"
BACKUP_DIR="${BACKUP_DIR:-$ROOT/backups}"
DRILL_IMAGE="${DRILL_IMAGE:-public.ecr.aws/docker/library/postgres@sha256:4ea94de574c17f0372722806c949757050fbb1cd7648410fe45d6bba275cc00e}"
DRILL_REPORT_DIR="${DRILL_REPORT_DIR:-$BACKUP_DIR/drills}"
DRILL_DB="gestiaph"

log() { printf '[restore-drill] %s\n' "$*" >&2; }
die() { log "ERROR: $*"; exit 1; }

sha256_check() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum -c "$1" >/dev/null; else shasum -a 256 -c "$1" >/dev/null; fi
}

command -v docker >/dev/null 2>&1 || die "docker is not installed or not on PATH"
docker info >/dev/null 2>&1 || die "docker daemon is not reachable"
[[ -d "$BACKUP_DIR" ]] || die "BACKUP_DIR does not exist: $BACKUP_DIR (run scripts/backup/pg-backup.sh first)"
BACKUP_DIR="$(cd "$BACKUP_DIR" && pwd)"

# Pick the dump: explicit BACKUP_FILE, or the newest by name (the name is the UTC timestamp).
if [[ -n "${BACKUP_FILE:-}" ]]; then
  dump="$BACKUP_FILE"
else
  shopt -s nullglob
  candidates=("$BACKUP_DIR"/gestiaph-*Z.dump)
  shopt -u nullglob
  dump=""
  if (( ${#candidates[@]} > 0 )); then dump="${candidates[${#candidates[@]}-1]}"; fi
fi
[[ -n "$dump" && -f "$dump" ]] || die "no gestiaph-*.dump backup found in $BACKUP_DIR"
dump="$(cd "$(dirname "$dump")" && pwd)/$(basename "$dump")"
base="${dump%.dump}"
manifest="$base.manifest.json"
sumfile="$base.dump.sha256"
[[ -f "$manifest" && -f "$sumfile" ]] || die "missing manifest or checksum next to $(basename "$dump")"

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
DRILL_REPORT="$DRILL_REPORT_DIR/restore-drill-$stamp.json"
container="gestiaph-restore-drill-$stamp-$RANDOM$RANDOM"
workdir="$(mktemp -d)"
key_table="$(python3 -I -c 'import json,sys; print(json.load(open(sys.argv[1]))["source"]["key_table"])' "$manifest")"
[[ "$key_table" =~ ^[a-z_][a-z0-9_]*$ ]] || die "manifest key_table is not a plain identifier"

DRILL_CONTAINER="$container"
DRILL_DUMP_FILE="$(basename "$dump")"
DRILL_DUMP_BYTES="$(wc -c < "$dump" | tr -d ' ')"
DRILL_CHECKSUM_OK="false"
DRILL_ERROR=""
DRILL_DATABASE_BYTES=""
DRILL_STARTED_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
DRILL_RTO_SECONDS=""
DRILL_RESTORE_SECONDS=""
t0="$(date +%s)"
export DRILL_STARTED_AT DRILL_RTO_SECONDS DRILL_RESTORE_SECONDS DRILL_DUMP_FILE DRILL_DUMP_BYTES DRILL_IMAGE
export DRILL_CONTAINER DRILL_CHECKSUM_OK DRILL_ERROR DRILL_DATABASE_BYTES

cleanup() {
  docker rm -f -v "$container" >/dev/null 2>&1 || true
  rm -rf -- "$workdir"
}
trap cleanup EXIT

# Writes the JSON report. With DRILL_ERROR set, the report has status "error" and no comparison.
# Otherwise it compares the restored fingerprint with the manifest and exits 1 on any mismatch.
write_report() {
  mkdir -p "$DRILL_REPORT_DIR"
  DRILL_REPORT="$DRILL_REPORT" DRILL_MANIFEST="$manifest" DRILL_RESTORED="$workdir/restored.json" \
  python3 -I - <<'PY'
import json, os, sys, datetime

env = os.environ
report_path = env["DRILL_REPORT"]
problems = []
checks = {}
report = {
    "tool": "pg-restore-drill",
    "started_at": env["DRILL_STARTED_AT"],
    "finished_at": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    "rto_seconds": int(env["DRILL_RTO_SECONDS"]) if env.get("DRILL_RTO_SECONDS") else None,
    "restore_seconds": int(env["DRILL_RESTORE_SECONDS"]) if env.get("DRILL_RESTORE_SECONDS") else None,
    "dump_file": env["DRILL_DUMP_FILE"],
    "dump_bytes": int(env["DRILL_DUMP_BYTES"]),
    "dump_checksum_ok": env["DRILL_CHECKSUM_OK"] == "true",
    "restored_database_bytes": int(env["DRILL_DATABASE_BYTES"]) if env.get("DRILL_DATABASE_BYTES") else None,
    "drill_image": env["DRILL_IMAGE"],
    "ephemeral_container": env["DRILL_CONTAINER"],
}

error = env.get("DRILL_ERROR", "")
if error:
    problems.append(error)
else:
    manifest = json.load(open(env["DRILL_MANIFEST"]))["source"]
    restored = json.load(open(env["DRILL_RESTORED"]))
    report["origin_server_version"] = manifest["server_version"]
    report["restored_server_version"] = restored["server_version"]

    def check(name, expected, actual):
        ok = expected == actual
        checks[name] = {"expected": expected, "actual": actual, "ok": ok}
        if not ok:
            problems.append(f"{name}: expected {expected!r}, got {actual!r}")

    check("public_table_count", manifest["public_table_count"], restored["public_table_count"])
    check("key_table", manifest["key_table"], restored["key_table"])
    check("key_table_rows", manifest["key_table_rows"], restored["key_table_rows"])
    check("tenant_tables", manifest["tenant_tables"], restored["tenant_tables"])
    check("tenant_tables_force_rls", manifest["tenant_tables_force_rls"], restored["tenant_tables_force_rls"])
    # Tables deliberately without RLS (apps/api/src/tenant/no-rls-tables.ts, NO_RLS_TENANT_TABLES). Keep this list in sync:
    # the G-TENANT inventory test checks each entry is still RLS-off with no policy.
    NO_RLS_TENANT_TABLES = {"event_store_pending_tenant", "event_store_tenant_lock"}
    check("origin_tenant_tables_without_force_rls", [],
          sorted(set(manifest["tenant_tables"]) - set(manifest["tenant_tables_force_rls"]) - NO_RLS_TENANT_TABLES))
    check("restored_tenant_tables_without_force_rls", [],
          sorted(set(restored["tenant_tables"]) - set(restored["tenant_tables_force_rls"]) - NO_RLS_TENANT_TABLES))
    report["restored_database_bytes"] = restored["database_bytes"]

report["checks"] = checks
report["problems"] = problems
report["status"] = "error" if error else ("pass" if not problems else "fail")
os.makedirs(os.path.dirname(report_path), exist_ok=True)
with open(report_path, "w", encoding="utf-8") as fh:
    json.dump(report, fh, indent=2, ensure_ascii=False)
    fh.write("\n")
print(f"[restore-drill] status={report['status']} report={report_path}", file=sys.stderr)
for p in problems:
    print(f"[restore-drill] FAILED {p}", file=sys.stderr)
sys.exit(0 if report["status"] == "pass" else 1)
PY
}

fail_drill() {
  DRILL_ERROR="$1"
  DRILL_RTO_SECONDS="$(( $(date +%s) - t0 ))"
  export DRILL_ERROR DRILL_RTO_SECONDS
  write_report || true
  die "$1"
}

log "dump: $(basename "$dump") ($DRILL_DUMP_BYTES bytes), container: $container, image: $DRILL_IMAGE"

(cd "$BACKUP_DIR" && sha256_check "$(basename "$sumfile")") || fail_drill "sha256 of the dump does not match its .sha256 file"
DRILL_CHECKSUM_OK="true"
export DRILL_CHECKSUM_OK

# Superuser password for the ephemeral instance only. It exists for this run and is never written to disk or argv.
POSTGRES_PASSWORD="$(openssl rand -hex 24)"
DRILL_OWNER_PASSWORD="$(openssl rand -hex 24)"
DRILL_API_PASSWORD="$(openssl rand -hex 24)"
DRILL_RELAY_PASSWORD="$(openssl rand -hex 24)"
export POSTGRES_PASSWORD DRILL_OWNER_PASSWORD DRILL_API_PASSWORD DRILL_RELAY_PASSWORD

docker inspect "$container" >/dev/null 2>&1 && fail_drill "container name already exists: $container"
docker run -d --name "$container" --label gestiaph.restore-drill=true \
  -e POSTGRES_PASSWORD -e POSTGRES_USER=postgres -e POSTGRES_DB="$DRILL_DB" \
  -v /var/lib/postgresql "$DRILL_IMAGE" >/dev/null \
  || fail_drill "could not start the ephemeral container from $DRILL_IMAGE"

ready=0
for _ in $(seq 1 90); do
  if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then ready=1; break; fi
  sleep 1
done
[[ "$ready" == 1 ]] || fail_drill "ephemeral Postgres did not become ready in 90 s"

# Roles the policies and grants refer to, created before the restore. Same SQL as the owner bootstrap.
docker exec -i -e DRILL_OWNER_PASSWORD -e DRILL_API_PASSWORD -e DRILL_RELAY_PASSWORD "$container" \
  sh -c 'exec psql -X -v ON_ERROR_STOP=1 -v owner_password="$DRILL_OWNER_PASSWORD" -v api_password="$DRILL_API_PASSWORD" -v relay_password="$DRILL_RELAY_PASSWORD" -U postgres -d "$POSTGRES_DB" -f -' \
  < "$ROOT/infra/postgres/sql/owner-bootstrap.sql" >/dev/null \
  || fail_drill "owner bootstrap failed on the ephemeral instance"

tr0="$(date +%s)"
docker cp "$dump" "$container:/tmp/restore.dump" >/dev/null || fail_drill "could not copy the dump into the container"
# --role makes pg_restore create the objects as gestiaph_owner (SET ROLE), as the migrations do in production.
# Not REASSIGN OWNED afterwards: the bootstrap superuser owns the template databases, and PostgreSQL refuses to
# reassign those objects ("required by the database system"), so that path never works for the compose superuser.
docker exec "$container" sh -c 'exec pg_restore --exit-on-error --no-owner --role=gestiaph_owner -U postgres -d "$POSTGRES_DB" /tmp/restore.dump' \
  || fail_drill "pg_restore failed"
DRILL_RESTORE_SECONDS="$(( $(date +%s) - tr0 ))"
export DRILL_RESTORE_SECONDS

# Fingerprint of the restored copy, through the superuser (bypasses RLS, as the origin fingerprint did).
docker exec -i "$container" sh -c 'exec psql -X -A -t -v ON_ERROR_STOP=1 -v key_table="$0" -U postgres -d "$POSTGRES_DB" -f -' \
  "$key_table" < "$SCRIPT_DIR/fingerprint.sql" > "$workdir/restored.json" \
  || fail_drill "fingerprint of the restored database failed"
DRILL_DATABASE_BYTES="$(python3 -I -c 'import json,sys; print(json.load(open(sys.argv[1]))["database_bytes"])' "$workdir/restored.json")"
export DRILL_DATABASE_BYTES
DRILL_RTO_SECONDS="$(( $(date +%s) - t0 ))"
export DRILL_RTO_SECONDS

if write_report; then
  log "restore drill PASSED in ${DRILL_RTO_SECONDS}s (RTO measured); report: $DRILL_REPORT"
else
  die "restore drill FAILED; see $DRILL_REPORT"
fi
