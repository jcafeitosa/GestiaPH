#!/usr/bin/env bash
# Writes the SeaweedFS S3 identity file for local dev from RECORDING_S3_* in the git-ignored .env (ADR-028 addendum).
# Output: infra/seaweedfs/secrets/s3.json (git-ignored). Without it SeaweedFS rejects every S3 request.
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
env_file="${ENV_FILE:-$root/.env}"
key="$(grep -E '^RECORDING_S3_ACCESS_KEY=' "$env_file" | head -1 | cut -d= -f2-)"
secret="$(grep -E '^RECORDING_S3_SECRET_KEY=' "$env_file" | head -1 | cut -d= -f2-)"
if [[ -z "$key" || -z "$secret" ]]; then
  echo "RECORDING_S3_ACCESS_KEY / RECORDING_S3_SECRET_KEY must be set in $env_file" >&2
  exit 1
fi
out="$root/infra/seaweedfs/secrets"
mkdir -p "$out"
chmod 700 "$out"
umask 077
printf '{"identities":[{"name":"recording-dev","credentials":[{"accessKey":"%s","secretKey":"%s"}],"actions":["Admin","Read","Write","List","Tagging"]}]}\n' "$key" "$secret" > "$out/s3.json"
echo "wrote $out/s3.json"
