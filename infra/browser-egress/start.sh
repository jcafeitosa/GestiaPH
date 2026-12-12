#!/bin/sh
set -eu

rotate_interval=${BROWSER_EGRESS_LOG_ROTATE_INTERVAL_SECONDS:-300}
rotate_max_bytes=${BROWSER_EGRESS_LOG_ROTATE_MAX_BYTES:-52428800}

case "$rotate_interval" in
  ''|*[!0-9]*) echo "invalid browser-egress log rotation interval" >&2; exit 1 ;;
esac
case "$rotate_max_bytes" in
  ''|*[!0-9]*) echo "invalid browser-egress log rotation threshold" >&2; exit 1 ;;
esac
[ "$rotate_interval" -gt 0 ] || { echo "browser-egress log rotation interval must be positive" >&2; exit 1; }
[ "$rotate_max_bytes" -gt 0 ] || { echo "browser-egress log rotation threshold must be positive" >&2; exit 1; }

squid -N -f /etc/squid/squid.conf &
squid_pid=$!

stop_squid() {
  if kill -0 "$squid_pid" 2>/dev/null; then
    kill -TERM "$squid_pid"
  fi
  wait "$squid_pid"
  exit 0
}

fail_squid() {
  echo "$1" >&2
  if kill -0 "$squid_pid" 2>/dev/null; then
    kill -TERM "$squid_pid"
    wait "$squid_pid" || exit 1
  fi
  exit 1
}

trap stop_squid TERM INT
while kill -0 "$squid_pid" 2>/dev/null; do
  sleep "$rotate_interval" || fail_squid "browser-egress log rotation timer failed"
  if ! kill -0 "$squid_pid" 2>/dev/null; then
    break
  fi

  access_size=$(wc -c < /var/log/squid/access.log) || fail_squid "cannot read browser-egress access.log size"
  cache_size=$(wc -c < /var/log/squid/cache.log) || fail_squid "cannot read browser-egress cache.log size"
  if [ "$access_size" -gt "$rotate_max_bytes" ] || [ "$cache_size" -gt "$rotate_max_bytes" ]; then
    squid -f /etc/squid/squid.conf -k rotate || fail_squid "browser-egress Squid log rotation failed"
  fi
done

wait "$squid_pid"
