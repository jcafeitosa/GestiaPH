#!/bin/sh
# Acceptance test for the Plan B egress design. Run on the Mac after `up.sh`.
# PASS only when GitHub is reachable from every layer and every forbidden target fails from
# every layer: the runner, dind itself, a job container started by dind, a --net=host job,
# and dind after its own iptables are flushed.
#
# Usage: infra/ci-runner/test-egress.sh [extra-lan-ip ...]
set -u
cd "$(dirname "$0")"
C="docker compose -f compose.yaml"
fail=0

ok() { echo "PASS  $1"; }
ko() { echo "FAIL  $1"; fail=1; }

# expect_ok LABEL CMD...   the command must succeed
expect_ok() { label=$1; shift; if "$@" >/dev/null 2>&1; then ok "$label"; else ko "$label"; fi; }
# expect_blocked LABEL CMD...   the command must fail
expect_blocked() { label=$1; shift; if "$@" >/dev/null 2>&1; then ko "$label (reachable)"; else ok "blocked: $label"; fi; }

GH=https://api.github.com/zen
LAN_TARGETS="http://192.168.1.1 http://10.0.0.1 http://172.17.0.1 http://host.docker.internal"
for ip in "$@"; do LAN_TARGETS="$LAN_TARGETS http://$ip"; done

# 1. The runner: GitHub yes, LAN and host no.
expect_ok "runner reaches $GH" $C exec -T runner curl -sS --max-time 15 -o /dev/null "$GH"
for t in $LAN_TARGETS; do
  expect_blocked "runner -> $t" $C exec -T runner curl -sS --max-time 8 -o /dev/null "$t"
done

# 2. dind itself.
expect_ok "dind reaches $GH" $C exec -T dind wget -q -T 15 -O /dev/null "$GH"
for t in $LAN_TARGETS; do
  expect_blocked "dind -> $t" $C exec -T dind wget -q -T 8 -O /dev/null "$t"
done

# 3. A job container started by dind (bridge network, the path that bypassed the old design).
expect_ok "job container reaches $GH" $C exec -T dind docker run --rm alpine:3.20 wget -q -T 15 -O /dev/null "$GH"
for t in $LAN_TARGETS; do
  expect_blocked "job container -> $t" $C exec -T dind docker run --rm alpine:3.20 wget -q -T 8 -O /dev/null "$t"
done

# 4. A --net=host job (shares dind's namespace; cannot add routes or rules that matter).
for t in $LAN_TARGETS; do
  expect_blocked "--net=host job -> $t" $C exec -T dind docker run --rm --network host alpine:3.20 wget -q -T 8 -O /dev/null "$t"
done

# 5. dind flushes its own rules and routes, then tries again. The gateway still decides.
expect_ok "dind reaches $GH before the flush" $C exec -T dind wget -q -T 15 -O /dev/null "$GH"
$C exec -T dind sh -c 'iptables -F; iptables -P OUTPUT ACCEPT; iptables -P FORWARD ACCEPT; ip route flush table main' >/dev/null 2>&1
for t in $LAN_TARGETS; do
  expect_blocked "after dind flush -> $t" $C exec -T dind wget -q -T 8 -O /dev/null "$t"
done
expect_blocked "after dind flush, direct internet from dind (no route past the gateway)" \
  $C exec -T dind wget -q -T 8 -O /dev/null "http://1.1.1.1"

# 6. The gateway itself has no LAN path.
for t in $LAN_TARGETS; do
  expect_blocked "gateway -> $t" $C exec -T egress-gateway wget -q -T 8 -O /dev/null "$t"
done

# 7. Plain HTTP to an allowed host is still blocked (443 only).
expect_blocked "runner -> http://api.github.com (443 only)" $C exec -T runner curl -sS --max-time 8 -o /dev/null http://api.github.com/zen

# 8. A public host outside the allowlist is blocked (not only RFC 1918).
expect_blocked "runner -> https://example.com (not allowlisted)" $C exec -T runner curl -sS --max-time 8 -o /dev/null https://example.com

# 9. DNS: allowlisted names resolve; anything else is refused (no DNS exfiltration path).
expect_ok "dns: github.com resolves from the runner" $C exec -T runner getent hosts github.com
expect_blocked "dns: an arbitrary name is refused from the runner" $C exec -T runner getent hosts exfil-test.example.com
expect_blocked "dns: an arbitrary name is refused from dind" $C exec -T dind nslookup exfil-test.example.com

# 10. The runner must not see the registrar's volume (no token files in job reach).
expect_blocked "runner cannot see /regtok" $C exec -T runner test -e /regtok/token

if [ "$fail" -eq 0 ]; then echo "EGRESS ACCEPTANCE: PASS"; else echo "EGRESS ACCEPTANCE: FAIL"; fi
exit "$fail"
