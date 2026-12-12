#!/usr/bin/env bash
# Isolated offline proof of the production Squid entrypoint's log rotation.
# Uses unique containers/volumes and network=none; never starts the Compose service.
set -euo pipefail

image='ubuntu/squid:6.13-25.04_beta@sha256:3de2e64f0ca6efdac3e98557607dc0f23050037f3885016d5d5bfcf9950501b8'
repo_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
config="$repo_root/infra/browser-egress/squid.conf"
entrypoint="$repo_root/infra/browser-egress/start.sh"
test_prefix="gestiaph-browser-egress-logs-$$"
rotation_container="${test_prefix}-rotation"
rotation_volume="${test_prefix}-rotation"
failure_container="${test_prefix}-failure"
failure_volume="${test_prefix}-failure"
test_dir="$(mktemp -d "${TMPDIR:-/tmp}/browser-egress-logs.XXXXXX")"
failure_config="$test_dir/squid.conf"
threshold=65536

cleanup() {
  docker rm --force "$rotation_container" "$failure_container" >/dev/null 2>&1 || true
  docker volume rm "$rotation_volume" "$failure_volume" >/dev/null 2>&1 || true
  rm -rf "$test_dir"
}
trap cleanup EXIT

fail() {
  printf 'FAIL: %s\n' "$1" >&2
  for container in "$rotation_container" "$failure_container"; do
    if docker inspect "$container" >/dev/null 2>&1; then
      docker logs "$container" >&2 || true
    fi
  done
  exit 1
}

run_squid() {
  local container=$1
  local volume=$2
  local config_file=$3

  docker volume create "$volume" >/dev/null
  docker run --pull=never --detach --name "$container" --network none --user proxy \
    --env BROWSER_EGRESS_LOG_ROTATE_INTERVAL_SECONDS=1 \
    --env BROWSER_EGRESS_LOG_ROTATE_MAX_BYTES="$threshold" \
    --volume "$volume:/var/log/squid" \
    --volume "$config_file:/etc/squid/squid.conf:ro" \
    --volume "$entrypoint:/usr/local/sbin/browser-egress:ro" \
    --entrypoint /bin/sh "$image" /usr/local/sbin/browser-egress >/dev/null
}

wait_ready() {
  local container=$1
  for _ in {1..50}; do
    if docker exec "$container" bash -c '</dev/tcp/127.0.0.1/3128' >/dev/null 2>&1; then
      return
    fi
    if [[ "$(docker inspect -f '{{.State.Running}}' "$container")" != true ]]; then
      fail "isolated Squid $container exited before listening"
    fi
    sleep 0.1
  done
  fail "isolated Squid $container did not listen on loopback"
}

request_loopback_denial() {
  local container=$1
  local status

  status="$(docker exec "$container" bash -c '
    exec 3<>/dev/tcp/127.0.0.1/3128
    printf "GET http://127.0.0.1/ HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n" >&3
    IFS= read -r status <&3
    printf "%s" "$status"
  ')"
  [[ "$status" == *' 403 '* ]] || fail "loopback request was not denied (status: $status)"
  docker exec "$container" grep -q 'TCP_DENIED/403' /var/log/squid/access.log ||
    fail 'Squid did not write the existing loopback ACL denial to access.log'
}

clear_logs() {
  local container=$1
  docker exec --user proxy "$container" sh -eu -c \
    ': > /var/log/squid/access.log; : > /var/log/squid/cache.log'
}

log_size() {
  local container=$1
  local log=$2
  docker exec "$container" stat -c '%s' "/var/log/squid/$log"
}

write_large_marker() {
  local container=$1
  local log=$2
  local marker=$3
  docker exec --user proxy "$container" sh -eu -c '
    printf "%s\n" "$1" >> "/var/log/squid/$2"
    printf "%131072s\n" "" >> "/var/log/squid/$2"
  ' sh "$marker" "$log"
}

rotated_log_contains() {
  local container=$1
  local log=$2
  local marker=$3
  docker exec "$container" grep -Fq -- "$marker" "/var/log/squid/$log.0" 2>/dev/null
}


wait_for_marker() {
  local container=$1
  local log=$2
  local marker=$3

  for _ in {1..50}; do
    if rotated_log_contains "$container" "$log" "$marker"; then
      return
    fi
    if [[ "$(docker inspect -f '{{.State.Running}}' "$container")" != true ]]; then
      fail "$container exited before scheduled rotation of $log"
    fi
    sleep 0.1
  done
  fail "scheduled rotation did not move $marker to $log.0"
}

count_rotated_files() {
  local container=$1
  local log=$2
  docker exec "$container" sh -eu -c \
    'find /var/log/squid -maxdepth 1 -type f -name "$1.[0-9]" | wc -l | tr -d "[:space:]"' \
    sh "$log"
}

wait_stopped() {
  local container=$1
  for _ in {1..50}; do
    if [[ "$(docker inspect -f '{{.State.Running}}' "$container")" == false ]]; then
      return
    fi
    sleep 0.1
  done
  fail "$container did not tear down after rotation failure"
}

[[ -r "$entrypoint" ]] || fail 'shared production entrypoint is missing'
run_squid "$rotation_container" "$rotation_volume" "$config"
wait_ready "$rotation_container"
[[ "$(docker exec "$rotation_container" id -un)" == proxy ]] || fail 'container is not running as proxy'
[[ "$(docker exec "$rotation_container" stat -c '%U' /var/log/squid)" == proxy ]] ||
  fail 'log volume is not owned by proxy'
docker exec --user proxy "$rotation_container" test -w /var/log/squid ||
  fail 'proxy cannot write the isolated log volume'

request_loopback_denial "$rotation_container"
clear_logs "$rotation_container"
[[ "$(log_size "$rotation_container" cache.log)" -lt "$threshold" ]] ||
  fail 'cache.log startup output already exceeds the isolated threshold'
write_large_marker "$rotation_container" access.log access-threshold-only
wait_for_marker "$rotation_container" access.log access-threshold-only
docker exec "$rotation_container" test -e /var/log/squid/cache.log.0 ||
  fail 'scheduled access.log threshold did not rotate cache.log too'

clear_logs "$rotation_container"
[[ "$(log_size "$rotation_container" access.log)" -lt "$threshold" ]] ||
  fail 'access.log was not below threshold before the cache.log case'
docker exec "$rotation_container" test -e /var/log/squid/access.log.0 ||
  fail 'cache.log case requires an existing access.log.0 backup'
cache_access_marker='cache-only-access-companion'
docker exec --user proxy "$rotation_container" sh -eu -c \
  'printf "%s\n" "$1" >> /var/log/squid/access.log' sh "$cache_access_marker"
[[ "$(log_size "$rotation_container" access.log)" -lt "$threshold" ]] ||
  fail 'cache-only access marker exceeded the access.log threshold'
if rotated_log_contains "$rotation_container" access.log "$cache_access_marker"; then
  fail 'stale access.log.0 matched the new cache-only marker before rotation'
fi
write_large_marker "$rotation_container" cache.log cache-threshold-only
wait_for_marker "$rotation_container" cache.log cache-threshold-only
wait_for_marker "$rotation_container" access.log "$cache_access_marker"

for index in {1..6}; do
  clear_logs "$rotation_container"
  access_marker="scheduled-access-$index"
  cache_marker="scheduled-cache-$index"
  write_large_marker "$rotation_container" access.log "$access_marker"
  write_large_marker "$rotation_container" cache.log "$cache_marker"
  wait_for_marker "$rotation_container" access.log "$access_marker"
  wait_for_marker "$rotation_container" cache.log "$cache_marker"
done

[[ "$(count_rotated_files "$rotation_container" access.log)" == 5 ]] ||
  fail 'access.log retention did not contain exactly five rotated files'
[[ "$(count_rotated_files "$rotation_container" cache.log)" == 5 ]] ||
  fail 'cache.log retention did not contain exactly five rotated files'
docker exec "$rotation_container" test ! -e /var/log/squid/access.log.5 ||
  fail 'access.log retention exceeded five rotated files'
docker exec "$rotation_container" test ! -e /var/log/squid/cache.log.5 ||
  fail 'cache.log retention exceeded five rotated files'

docker stop --time 5 "$rotation_container" >/dev/null ||
  fail 'production entrypoint did not accept graceful teardown'
[[ "$(docker inspect -f '{{.State.ExitCode}}' "$rotation_container")" == 0 ]] ||
  fail 'graceful teardown did not return a clean container exit'

sed 's|^pid_filename /var/log/squid/squid.pid$|pid_filename none|' "$config" > "$failure_config"
grep -Fxq 'pid_filename none' "$failure_config" || fail 'could not prepare isolated rotation-failure config'
run_squid "$failure_container" "$failure_volume" "$failure_config"
wait_ready "$failure_container"
clear_logs "$failure_container"
write_large_marker "$failure_container" access.log rotate-failure-trigger
wait_stopped "$failure_container"
exit_code="$(docker wait "$failure_container")"
[[ "$exit_code" != 0 ]] || fail 'rotation failure did not produce a failing container exit'
failure_logs="$(docker logs "$failure_container" 2>&1)"
[[ "$failure_logs" == *'browser-egress Squid log rotation failed'* ]] ||
  fail 'rotation failure was not reported by the production entrypoint'
[[ "$failure_logs" == *'no pid_filename configured'* ]] ||
  fail 'failure case did not exercise Squid control-command failure'

printf 'browser-egress logs acceptance: both scheduled thresholds, new cache-phase access marker, stale-backup rejection, five-file retention, and failure teardown passed\n'
