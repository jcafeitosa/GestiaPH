#!/bin/sh
# Egress allowlist for the Plan B runner. Runs as the only process that owns the network
# namespace shared by `runner` and `dind` (see compose.yaml). Default policy is DROP for
# OUTPUT and FORWARD (IPv4 and IPv6). Only GitHub, the container registries and the upstream
# DNS resolvers are reachable on 443/53. Host, LAN and other compose projects are not.
#
# Allowlist is built at startup from GitHub's published ranges (api.github.com/meta) and
# from DNS lookups of the hosts below. Restart the guard to refresh it (ranges and CDN IPs rotate).
set -eu

HOSTS="github.com api.github.com codeload.github.com objects.githubusercontent.com \
ghcr.io pkg-containers.githubusercontent.com registry-1.docker.io auth.docker.io \
production.cloudflare.docker.com"

apk add --no-cache iptables ip6tables jq bind-tools curl >/dev/null

# 1. Build the allowlist while egress is still open (this runs before the policies are set).
meta=$(mktemp)
curl -fsS --max-time 30 https://api.github.com/meta -o "$meta"
ranges=$(jq -r '(.actions + .api + .web + .packages)[]' "$meta" | grep -E '^[0-9.]+/[0-9]+$' | sort -u)
ips=""
for h in $HOSTS; do
  for ip in $(getent hosts "$h" | awk '{print $1}' | grep -E '^[0-9.]+$' || true); do
    ips="$ips $ip"
  done
done
dns=$(awk '/^nameserver/ {print $2}' /etc/resolv.conf | grep -v '^127\.' | grep -E '^[0-9.]+$' || true)
dind_ip=$(getent hosts dind | awk '{print $1}' | head -n1 || true)

# 2. Apply the policies.
iptables -F; iptables -X
ip6tables -F; ip6tables -X
for chain in OUTPUT FORWARD; do
  iptables -P "$chain" DROP
  ip6tables -P "$chain" DROP
done
iptables -P INPUT ACCEPT
ip6tables -P INPUT DROP
for t in iptables ip6tables; do
  $t -A OUTPUT -o lo -j ACCEPT
  $t -A INPUT -i lo -j ACCEPT
  $t -A OUTPUT -m state --state ESTABLISHED,RELATED -j ACCEPT
  $t -A FORWARD -m state --state ESTABLISHED,RELATED -j ACCEPT
done

# DNS: Docker's embedded resolver and the upstream resolvers only.
for proto in udp tcp; do
  iptables -A OUTPUT -p "$proto" --dport 53 -d 127.0.0.11 -j ACCEPT
  iptables -A FORWARD -p "$proto" --dport 53 -d 127.0.0.11 -j ACCEPT
  for ns in $dns; do
    iptables -A OUTPUT -p "$proto" --dport 53 -d "$ns" -j ACCEPT
    iptables -A FORWARD -p "$proto" --dport 53 -d "$ns" -j ACCEPT
  done
done

# HTTPS (443) to GitHub and registry addresses only.
for r in $ranges $(for ip in $ips; do echo "$ip/32"; done); do
  iptables -A OUTPUT -p tcp -d "$r" --dport 443 -j ACCEPT
  iptables -A FORWARD -p tcp -d "$r" --dport 443 -j ACCEPT
done

# Only the dind API port (2376, TLS) inside this namespace, so the runner can reach its daemon.
if [ -n "$dind_ip" ]; then
  iptables -A OUTPUT -p tcp -d "$dind_ip" --dport 2376 -j ACCEPT
fi

# Everything else is logged (rate limited) and dropped by the policy.
iptables -A OUTPUT -m limit --limit 5/min -j LOG --log-prefix "egress-drop: "
iptables -A FORWARD -m limit --limit 5/min -j LOG --log-prefix "egress-drop: "
ip6tables -A OUTPUT -m limit --limit 5/min -j LOG --log-prefix "egress-drop6: "

echo "egress-guard: policy applied ($(echo "$ranges" | wc -l) ranges, $(echo $ips | wc -w) addresses)"
exec sleep infinity
