#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "$0")" && pwd -P)"
test_root="$(mktemp -d "${TMPDIR:-/tmp}/gen-s3-config-test.XXXXXX")"
trap 'rm -rf "$test_root"' EXIT

repo="$test_root/repo"
seaweedfs_dir="$repo/infra/seaweedfs"
secrets_dir="$seaweedfs_dir/secrets"
config_file="$secrets_dir/s3.json"
script="$seaweedfs_dir/gen-s3-config.sh"
log="$test_root/generator.log"
mkdir -p "$seaweedfs_dir"
cp "$script_dir/gen-s3-config.sh" "$script"

access_key='access-"quoted"-\slash=equals#hash$literal'
secret_key='secret-"quoted"-\tail=equals#hash$literal'
second_access_key='second-"access"-\value=with#specials'
second_secret_key='second-"secret"-\value=with#specials'
valid_env="$test_root/valid.env"
second_env="$test_root/second.env"
missing_access_env="$test_root/missing-access.env"
missing_secret_env="$test_root/missing-secret.env"

write_env() {
  local path="$1" key="$2" secret="$3"
  printf 'RECORDING_S3_ACCESS_KEY=%s\nRECORDING_S3_SECRET_KEY=%s\n' "$key" "$secret" > "$path"
}

run_generator() {
  ENV_FILE="$1" bash "$script" > "$log" 2>&1
}

fail() {
  printf 'FAIL: %s\n' "$1" >&2
  exit 1
}

assert_no_keys_in_log() {
  if grep -Fq "$access_key" "$log" || grep -Fq "$secret_key" "$log" || \
    grep -Fq "$second_access_key" "$log" || grep -Fq "$second_secret_key" "$log"; then
    fail 'generator output exposed a credential'
  fi
}

assert_identity() {
  local path="$1" expected_access="$2" expected_secret="$3"
  if ! CONFIG_PATH="$path" EXPECTED_ACCESS_KEY="$expected_access" EXPECTED_SECRET_KEY="$expected_secret" \
    python3 -c '
import json, os
with open(os.environ["CONFIG_PATH"], encoding="utf-8") as config_file:
    data = json.load(config_file)
expected = {
    "identities": [{
        "name": "recording-dev",
        "credentials": [{
            "accessKey": os.environ["EXPECTED_ACCESS_KEY"],
            "secretKey": os.environ["EXPECTED_SECRET_KEY"],
        }],
        "actions": ["Admin", "Read", "Write", "List", "Tagging"],
    }]
}
assert data == expected
' >/dev/null 2>&1; then
    fail 'generated identity JSON did not round-trip'
  fi
}

assert_mode() {
  local path="$1" expected_mode="$2"
  if ! CONFIG_PATH="$path" EXPECTED_MODE="$expected_mode" python3 -c '
import os, stat
mode = stat.S_IMODE(os.stat(os.environ["CONFIG_PATH"]).st_mode)
assert mode == int(os.environ["EXPECTED_MODE"], 8)
' >/dev/null 2>&1; then
    fail 'generated path permissions were not restrictive'
  fi
}

expect_missing_key_failure() {
  local env_file="$1"
  if run_generator "$env_file"; then
    fail 'generator accepted a missing credential'
  fi
  if ! grep -Fq 'RECORDING_S3_ACCESS_KEY / RECORDING_S3_SECRET_KEY must be set' "$log"; then
    fail 'missing credential did not produce explicit validation'
  fi
  assert_no_keys_in_log
}

# The Python prerequisite must fail before the script inspects even a synthetic ENV_FILE.
python_bin_missing="$test_root/no-python-bin"
mkdir -p "$python_bin_missing"
if ENV_FILE="$test_root/unread-synthetic.env" PATH="$python_bin_missing" /bin/bash "$script" > "$log" 2>&1; then
  fail 'generator succeeded without Python 3'
fi
if ! grep -Fq 'Python 3 (python3) is required to generate the S3 configuration' "$log"; then
  fail 'missing Python 3 did not produce explicit early validation'
fi
if grep -Fq 'must be set in' "$log"; then
  fail 'generator inspected ENV_FILE before checking Python 3'
fi
assert_no_keys_in_log

write_env "$valid_env" "$access_key" "$secret_key"
if ! run_generator "$valid_env"; then
  fail 'generator rejected synthetic credentials with special characters'
fi
assert_identity "$config_file" "$access_key" "$secret_key"
assert_mode "$secrets_dir" 700
assert_mode "$config_file" 600
assert_no_keys_in_log

# Re-execution must atomically replace a permissive existing file with mode 0600.
printf 'old-valid-config\n' > "$config_file"
chmod 644 "$config_file"
write_env "$second_env" "$second_access_key" "$second_secret_key"
if ! run_generator "$second_env"; then
  fail 'generator rejected the second synthetic invocation'
fi
assert_identity "$config_file" "$second_access_key" "$second_secret_key"
assert_mode "$config_file" 600
assert_no_keys_in_log

# Missing either key must fail before replacing the last valid configuration.
cp "$config_file" "$test_root/valid-snapshot.json"
printf 'RECORDING_S3_SECRET_KEY=%s\n' "$secret_key" > "$missing_access_env"
printf 'RECORDING_S3_ACCESS_KEY=%s\n' "$access_key" > "$missing_secret_env"
expect_missing_key_failure "$missing_access_env"
if ! cmp -s "$config_file" "$test_root/valid-snapshot.json"; then
  fail 'missing access key changed the previously valid file'
fi
expect_missing_key_failure "$missing_secret_env"
if ! cmp -s "$config_file" "$test_root/valid-snapshot.json"; then
  fail 'missing secret key changed the previously valid file'
fi

# Refuse to follow a target symlink or a symlinked secrets directory.
rm -f "$config_file"
printf 'untouched-sentinel\n' > "$test_root/sentinel"
cp "$test_root/sentinel" "$test_root/sentinel-snapshot"
ln -s "$test_root/sentinel" "$config_file"
if run_generator "$second_env"; then
  fail 'generator followed a symlinked config file'
fi
if [[ ! -L "$config_file" ]] || ! cmp -s "$test_root/sentinel" "$test_root/sentinel-snapshot"; then
  fail 'target symlink or its destination changed'
fi
assert_no_keys_in_log

rm -f "$config_file"
rm -rf "$secrets_dir"
mkdir "$test_root/external-secrets"
chmod 755 "$test_root/external-secrets"
ln -s "$test_root/external-secrets" "$secrets_dir"
if run_generator "$second_env"; then
  fail 'generator followed a symlinked secrets directory'
fi
if [[ ! -L "$secrets_dir" ]] || [[ -e "$test_root/external-secrets/s3.json" ]]; then
  fail 'symlinked secrets directory was modified'
fi
assert_mode "$test_root/external-secrets" 755
assert_no_keys_in_log

printf 'gen-s3-config focused tests: PASS\n'
