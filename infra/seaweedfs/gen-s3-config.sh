#!/usr/bin/env bash
# Writes the SeaweedFS S3 identity file for local dev from RECORDING_S3_* in the git-ignored .env (ADR-028 addendum).
# Output: infra/seaweedfs/secrets/s3.json (git-ignored). Without it SeaweedFS rejects every S3 request.
set -euo pipefail
if ! command -v python3 >/dev/null 2>&1; then
  printf 'Python 3 (python3) is required to generate the S3 configuration\n' >&2
  exit 1
fi

root="$(cd "$(dirname "$0")/../.." && pwd -P)"
env_file="${ENV_FILE:-$root/.env}"

if [[ ! -f "$env_file" || ! -r "$env_file" ]]; then
  printf 'RECORDING_S3_ACCESS_KEY / RECORDING_S3_SECRET_KEY must be set in %s\n' "$env_file" >&2
  exit 1
fi

key="$(grep -m 1 '^RECORDING_S3_ACCESS_KEY=' "$env_file" | cut -d= -f2- || true)"
secret="$(grep -m 1 '^RECORDING_S3_SECRET_KEY=' "$env_file" | cut -d= -f2- || true)"
if [[ -z "$key" || -z "$secret" ]]; then
  printf 'RECORDING_S3_ACCESS_KEY / RECORDING_S3_SECRET_KEY must be set in %s\n' "$env_file" >&2
  exit 1
fi

out="$root/infra/seaweedfs/secrets"
if [[ -L "$root/infra" || -L "$root/infra/seaweedfs" || -L "$out" ]]; then
  printf 'Refusing symlink in S3 configuration output path\n' >&2
  exit 1
fi
if [[ -e "$out" && ! -d "$out" ]]; then
  printf 'S3 configuration output path is not a directory\n' >&2
  exit 1
fi

mkdir -p "$out"
if [[ -L "$root/infra" || -L "$root/infra/seaweedfs" || -L "$out" || ! -d "$out" ]]; then
  printf 'Refusing symlink or invalid S3 configuration output directory\n' >&2
  exit 1
fi
chmod 700 "$out"

target="$out/s3.json"
if [[ -L "$target" ]]; then
  printf 'Refusing symlink at S3 configuration file\n' >&2
  exit 1
fi
if [[ -e "$target" && ! -f "$target" ]]; then
  printf 'S3 configuration target is not a regular file\n' >&2
  exit 1
fi

umask 077
tmp="$(mktemp "$out/.s3.json.XXXXXX")"
cleanup() {
  if [[ -n "$tmp" && -e "$tmp" ]]; then
    rm -f "$tmp"
  fi
}
trap cleanup EXIT
chmod 600 "$tmp"

if ! RECORDING_S3_ACCESS_KEY="$key" RECORDING_S3_SECRET_KEY="$secret" python3 -c '
import json
import os
import sys

identity = {
    "name": "recording-dev",
    "credentials": [{
        "accessKey": os.environ["RECORDING_S3_ACCESS_KEY"],
        "secretKey": os.environ["RECORDING_S3_SECRET_KEY"],
    }],
    "actions": ["Admin", "Read", "Write", "List", "Tagging"],
}
json.dump({"identities": [identity]}, sys.stdout, separators=(",", ":"))
sys.stdout.write("\n")
' > "$tmp"; then
  printf 'Unable to serialize S3 configuration\n' >&2
  exit 1
fi

if [[ -L "$target" || ( -e "$target" && ! -f "$target" ) ]]; then
  printf 'Refusing symlink or invalid S3 configuration target\n' >&2
  exit 1
fi
mv -f "$tmp" "$target"
tmp=""
printf 'wrote %s\n' "$target"
