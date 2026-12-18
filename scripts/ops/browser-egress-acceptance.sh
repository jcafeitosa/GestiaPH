#!/usr/bin/env bash
# Acceptance test for the browser-egress proxy (infra/browser-egress/squid.conf).
#
# Runs a throwaway curl container on the `agents` network and sends requests
# through browser-egress:3128. Every non-public target must be refused (403),
# and a public target must still be reachable. Needs a running Docker daemon and
# `docker compose up -d browser-egress`. Does not touch volumes or other containers.
set -euo pipefail

PROXY_HOST="browser-egress"
PROXY_PORT="3128"
CURL_IMAGE="${CURL_IMAGE:-curlimages/curl:8.11.1}"   # [VERIFICAR] tag before first run
PUBLIC_URL="${PUBLIC_URL:-http://example.com/}"       # set PUBLIC_URL= to skip the allow check

cid="$(docker compose ps -q "$PROXY_HOST")"
if [[ -z "$cid" ]]; then
  echo "FAIL: $PROXY_HOST is not running. Start it with: docker compose up -d $PROXY_HOST" >&2
  exit 1
fi

net="$(docker inspect -f '{{range $k, $v := .NetworkSettings.Networks}}{{$k}}{{"\n"}}{{end}}' "$cid" | grep -E '_agents$|^agents$' | head -1)"
if [[ -z "$net" ]]; then
  echo "FAIL: $PROXY_HOST is not attached to the agents network" >&2
  exit 1
fi

failures=0

# Volume ownership on the log path: the proxy user must own it on every arch (aarch64 check).
owner="$(docker exec "$cid" stat -c '%U' /var/log/squid 2>/dev/null || true)"
if [[ "$owner" == "proxy" ]]; then
  echo "ok    log dir owned by proxy"
else
  echo "FAIL  log dir owner is '${owner:-unknown}', expected proxy" >&2; failures=$((failures + 1))
fi

# probe <expect: deny|allow> <label> <url-or-target> [curl args...]
probe() {
  local expect="$1" label="$2" target="$3"
  shift 3
  local code
  code="$(docker run --rm --network "$net" "$CURL_IMAGE" \
    -s -o /dev/null -m 15 -w '%{http_code}' \
    -x "http://$PROXY_HOST:$PROXY_PORT" "$@" "$target" 2>/dev/null || true)"
  code="${code:-000}"
  if [[ "$expect" == deny ]]; then
    if [[ "$code" == "403" ]]; then
      echo "ok    deny  $label ($code)"
    elif [[ "$target" == https://* && "$code" == "000" ]]; then
      # A refused CONNECT has no HTTP status for curl to report. Confirm it in the proxy log.
      local host_port="${target#https://}"; host_port="${host_port%%/*}"
      if docker exec "$cid" tail -n 200 /var/log/squid/access.log 2>/dev/null | grep -F "TCP_DENIED/403" | grep -q -F "CONNECT $host_port "; then
        echo "ok    deny  $label (CONNECT refused, seen in proxy log)"
      else
        echo "FAIL  deny  $label (no refusal in proxy log)"; failures=$((failures + 1))
      fi
    else
      echo "FAIL  deny  $label (got $code)"; failures=$((failures + 1))
    fi
  else
    if [[ "$code" =~ ^[23] ]]; then
      echo "ok    allow $label ($code)"
    else
      echo "FAIL  allow $label (got $code)"; failures=$((failures + 1))
    fi
  fi
}

# IPv4 non-public ranges, loopback, metadata, and hostnames that point at them.
for target in \
  "http://127.0.0.1/" "http://127.1.2.3/" "http://0.0.0.0/" \
  "http://10.0.0.1/" "http://172.16.0.1/" "http://172.31.255.1/" "http://192.168.1.1/" \
  "http://100.64.0.1/" "http://169.254.169.254/latest/meta-data/" "http://169.254.0.1/" \
  "http://224.0.0.1/" "http://localhost/" "http://metadata.google.internal/"; do
  probe deny "$target" "$target"
done

# IPv6 literals in every form, plus IPv4-mapped forms.
for target in "http://[::1]/" "http://[::]/" "http://[fe80::1]/" "http://[fc00::1]/" \
  "http://[::ffff:127.0.0.1]/" "http://[::ffff:169.254.169.254]/"; do
  probe deny "$target" "$target"
done

# CONNECT (HTTPS tunnels): private targets refused, and ports other than 443 refused.
probe deny "CONNECT 127.0.0.1:443" "https://127.0.0.1:443/"
probe deny "CONNECT 169.254.169.254:443" "https://169.254.169.254:443/"
probe deny "CONNECT [::1]:443" "https://[::1]:443/"
probe deny "non-web port 22 on a public host" "http://example.com:22/"

if [[ -n "$PUBLIC_URL" ]]; then
  probe allow "public $PUBLIC_URL" "$PUBLIC_URL"
fi

if (( failures > 0 )); then
  echo "browser-egress acceptance: $failures check(s) failed" >&2
  exit 1
fi
echo "browser-egress acceptance: all checks passed"
