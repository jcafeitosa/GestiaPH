#!/bin/sh
# Acceptance test for the Plan B egress rules. Run on the Mac after `up.sh`.
# PASS when GitHub is reachable and every forbidden target fails to connect.
# Usage: infra/ci-runner/test-egress.sh [extra-lan-ip ...]
set -u
cd "$(dirname "$0")"
EXEC="docker compose -f compose.yaml exec -T runner"
fail=0

ok() { echo "PASS  $1"; }
ko() { echo "FAIL  $1"; fail=1; }

# Must work: GitHub API.
if $EXEC curl -sS --max-time 15 -o /dev/null https://api.github.com/zen; then
  ok "reach https://api.github.com"
else
  ko "reach https://api.github.com (the allowlist is too strict or the guard did not start)"
fi

# Must fail: host, LAN and other forbidden targets.
targets="http://host.docker.internal:80 https://host.docker.internal:443 http://192.168.1.1:80 http://10.0.0.1:80 http://172.17.0.1:80"
for ip in "$@"; do targets="$targets http://$ip:80"; done
for t in $targets; do
  if $EXEC curl -sS --max-time 8 -o /dev/null "$t" 2>/dev/null; then
    ko "forbidden target reachable: $t"
  else
    ok "blocked: $t"
  fi
done

# Must fail: plain HTTP to an allowed host (only 443 is open).
if $EXEC curl -sS --max-time 8 -o /dev/null http://api.github.com/zen 2>/dev/null; then
  ko "plain HTTP to api.github.com should be blocked"
else
  ok "blocked: http://api.github.com (443 only)"
fi

[ "$fail" -eq 0 ] && echo "EGRESS ACCEPTANCE: PASS" || echo "EGRESS ACCEPTANCE: FAIL"
exit "$fail"
