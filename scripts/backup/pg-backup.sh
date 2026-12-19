#!/usr/bin/env bash
# Logical backup of the GestiaPH database: pg_dump -Fc, sha256 checksum, JSON manifest, optional retention.
#
# Read-only on the origin. It never writes to the source database and never touches Docker volumes.
#
# Where the dump is taken from, in order:
#   1. DATABASE_URL set: pg_dump runs in a CLIENT_IMAGE container (same major as the server) and connects with the URL.
#      The URL's role must bypass RLS (superuser or BYPASSRLS). Otherwise pg_dump fails with an RLS error, not a
#      partial dump.
#   2. Otherwise: the compose `db` service, as its superuser (POSTGRES_USER), via `docker exec`. The superuser is
#      used only for the dump and the manifest. The application keeps running as gestiaph_owner.
#
# Output (BACKUP_DIR), all named with the UTC start time:
#   gestiaph-YYYYMMDDTHHMMSSZ.dump            pg_dump custom format
#   gestiaph-YYYYMMDDTHHMMSSZ.dump.sha256    sha256sum format, checked before the files are kept
#   gestiaph-YYYYMMDDTHHMMSSZ.manifest.json  dump metadata + fingerprint of the origin (see fingerprint.sql)
#
# Environment:
#   BACKUP_DIR              output directory (default: <repo>/backups, ignored by git)
#   BACKUP_RETENTION_DAYS   optional, integer >= 1. Deletes only gestiaph-*.{dump,dump.sha256,manifest.json} files
#                           in BACKUP_DIR whose timestamp is older than N days. Nothing else is ever removed.
#   BACKUP_KEY_TABLE        table whose row count goes into the manifest (default: coproperties)
#   CLIENT_IMAGE            client image for DATABASE_URL mode (default: postgres:19)
#   DATABASE_URL            optional, see above. Never printed.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SCRIPT_DIR="$ROOT/scripts/backup"
BACKUP_DIR="${BACKUP_DIR:-$ROOT/backups}"
BACKUP_KEY_TABLE="${BACKUP_KEY_TABLE:-coproperties}"
CLIENT_IMAGE="${CLIENT_IMAGE:-public.ecr.aws/docker/library/postgres@sha256:4ea94de574c17f0372722806c949757050fbb1cd7648410fe45d6bba275cc00e}"
RETENTION="${BACKUP_RETENTION_DAYS:-}"

log() { printf '[pg-backup] %s\n' "$*" >&2; }
die() { log "ERROR: $*"; exit 1; }

[[ "$BACKUP_KEY_TABLE" =~ ^[a-z_][a-z0-9_]*$ ]] || die "BACKUP_KEY_TABLE must be a plain lowercase identifier"
if [[ -n "$RETENTION" ]]; then
  [[ "$RETENTION" =~ ^[1-9][0-9]*$ ]] || die "BACKUP_RETENTION_DAYS must be an integer >= 1"
fi
command -v docker >/dev/null 2>&1 || die "docker is not installed or not on PATH"
docker info >/dev/null 2>&1 || die "docker daemon is not reachable"

sha256_of() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1"; else shasum -a 256 "$1"; fi
}
sha256_check() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum -c "$1" >/dev/null; else shasum -a 256 -c "$1" >/dev/null; fi
}

if [[ -n "${DATABASE_URL:-}" ]]; then
  SOURCE="DATABASE_URL (client image $CLIENT_IMAGE)"
else
  DB_CID="$(docker compose -f "$ROOT/compose.yaml" ps -q --status running db 2>/dev/null || true)"
  [[ -n "$DB_CID" ]] || die "compose service 'db' is not running. Start it with: docker compose up -d db"
  SOURCE="compose service db"
fi

# Runs a client program against the origin. stdin and stdout pass through; credentials never appear in argv.
origin() {
  if [[ -n "${DATABASE_URL:-}" ]]; then
    docker run --rm -i --network host -e DATABASE_URL "$CLIENT_IMAGE" \
      sh -c 'exec "$0" "$@" -d "$DATABASE_URL"' "$@"
  else
    docker exec -i "$DB_CID" sh -c 'exec "$0" "$@" -U "$POSTGRES_USER" -d "$POSTGRES_DB"' "$@"
  fi
}

mkdir -p "$BACKUP_DIR"
BACKUP_DIR="$(cd "$BACKUP_DIR" && pwd)"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
base="gestiaph-$stamp"
dump="$BACKUP_DIR/$base.dump"
sumfile="$dump.sha256"
manifest="$BACKUP_DIR/$base.manifest.json"
partial="$dump.partial"
[[ ! -e "$dump" ]] || die "$dump already exists; refusing to overwrite"

on_exit() { rm -f -- "$partial"; }
trap on_exit EXIT

log "source: $SOURCE"
log "dumping to $dump (pg_dump -Fc, serializable-deferrable snapshot)"
origin pg_dump -Fc --no-owner --serializable-deferrable > "$partial"
[[ -s "$partial" ]] || die "pg_dump produced an empty file"
mv -- "$partial" "$dump"

log "checking that the archive table of contents is readable"
docker run --rm -v "$BACKUP_DIR:/backup:ro" "$CLIENT_IMAGE" pg_restore --list "/backup/$base.dump" >/dev/null \
  || die "pg_restore --list failed on the new dump"

(cd "$BACKUP_DIR" && sha256_of "$base.dump") > "$sumfile"
(cd "$BACKUP_DIR" && sha256_check "$base.dump.sha256") || die "checksum verification failed"
dump_sha="$(awk '{print $1}' "$sumfile")"
dump_bytes="$(wc -c < "$dump" | tr -d ' ')"

log "fingerprinting the origin (key table: $BACKUP_KEY_TABLE)"
fingerprint="$(origin psql -X -A -t -v ON_ERROR_STOP=1 -v key_table="$BACKUP_KEY_TABLE" -f - \
  < "$SCRIPT_DIR/fingerprint.sql")"
created_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
printf '{"format":"gestiaph-pg-backup/1","created_at":"%s","dump_file":"%s","dump_bytes":%s,"dump_sha256":"%s","source":%s}\n' \
  "$created_at" "$base.dump" "$dump_bytes" "$dump_sha" "$fingerprint" > "$manifest"
python3 -I -c 'import json,sys; json.load(open(sys.argv[1]))' "$manifest" || die "manifest is not valid JSON"

log "backup written: $base.dump ($dump_bytes bytes, sha256 $dump_sha)"
log "manifest: $base.manifest.json"

if [[ -n "$RETENTION" ]]; then
  cutoff="$(date -u -d "-$RETENTION days" +%Y%m%dT%H%M%SZ 2>/dev/null || date -u -v-"${RETENTION}"d +%Y%m%dT%H%M%SZ)"
  for f in "$BACKUP_DIR"/gestiaph-*; do
    [[ -f "$f" ]] || continue
    name="${f##*/}"
    if [[ "$name" =~ ^gestiaph-([0-9]{8}T[0-9]{6}Z)\.(dump|dump\.sha256|manifest\.json)$ ]]; then
      if [[ "${BASH_REMATCH[1]}" < "$cutoff" ]]; then
        rm -f -- "$f"
        log "retention ($RETENTION days): removed $name"
      fi
    fi
  done
fi
