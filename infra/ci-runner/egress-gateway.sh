#!/bin/sh
# Egress gateway for the Plan B runner. This container is the ONLY thing attached to both
# networks: `ci-internal` (internal: true, no route out, shared with runner, dind and registrar)
# and `ci-egress` (the way out). The runner, dind and every container dind starts can reach the
# internet only through this gateway, and this container is outside their control: they cannot
# change these rules. Covers jobs in dind, --net=host jobs and any iptables flush inside dind.
#
# Forwarding policy: DROP. Allowed: established traffic; TCP 443 to GitHub and registry addresses.
# Denied first, whatever the allowlist holds: RFC 1918, link-local and CGNAT (host, LAN, OrbStack).
# DNS: dnsmasq on the internal address answers only the allowlisted domains; everything else is refused.
set -eu

INT_NET="172.28.0.0/24"
DNS_DOMAINS="github.com githubusercontent.com githubapp.com ghcr.io docker.io docker.com cloudflare.docker.com"
INT_IP="172.28.0.2"
HOSTS="github.com api.github.com codeload.github.com objects.githubusercontent.com \
ghcr.io pkg-containers.githubusercontent.com registry-1.docker.io auth.docker.io \
production.cloudflare.docker.com broker.actions.githubusercontent.com \
results-receiver.actions.githubusercontent.com"

# Fail closed from the first instant: no forwarding until the allowlist is in place.
# The gateway's own OUTPUT stays open only long enough to fetch the tools and the allowlist.
iptables -P FORWARD DROP
ip6tables -P FORWARD DROP
sysctl -w net.ipv4.ip_forward=0 >/dev/null 2>&1 || true

apk add --no-cache iptables ip6tables jq dnsmasq curl bind-tools >/dev/null

# 1. Allowlist, built while egress is still open.
meta=$(mktemp)
curl -fsS --max-time 30 https://api.github.com/meta -o "$meta"
ranges=$(jq -r '(.actions + .api + .web + .packages)[]' "$meta" | grep -E '^[0-9.]+/[0-9]+$' | sort -u)
ips=""
for h in $HOSTS; do
  for ip in $(getent hosts "$h" | awk '{print $1}' | grep -E '^[0-9.]+$' || true); do
    ips="$ips $ip/32"
  done
done

EGRESS_IF=$(ip route show default | awk '{print $5; exit}')
INTERNAL_IF=$(ip -o -4 addr show | awk -v ip="$INT_IP" '$4 ~ "^"ip"/" {print $2; exit}')
[ -n "$EGRESS_IF" ] && [ -n "$INTERNAL_IF" ] || { echo "egress-gateway: interfaces not found" >&2; exit 1; }

# 2. Forwarding and NAT, only for the internal network.
sysctl -w net.ipv4.ip_forward=1 >/dev/null
iptables -t nat -F
iptables -t nat -A POSTROUTING -s "$INT_NET" -o "$EGRESS_IF" -j MASQUERADE

# 3. Filter rules. Policies first, then explicit accepts.
iptables -F FORWARD; iptables -F OUTPUT
iptables -P FORWARD DROP
iptables -P OUTPUT DROP
iptables -P INPUT DROP
ip6tables -F; ip6tables -P FORWARD DROP; ip6tables -P OUTPUT DROP; ip6tables -P INPUT DROP

iptables -A INPUT -i lo -j ACCEPT
iptables -A INPUT -m state --state ESTABLISHED,RELATED -j ACCEPT
# dnsmasq answers the internal network on 172.28.0.2:53.
iptables -A INPUT -i "$INTERNAL_IF" -p udp --dport 53 -j ACCEPT
iptables -A INPUT -i "$INTERNAL_IF" -p tcp --dport 53 -j ACCEPT

iptables -A OUTPUT -o lo -j ACCEPT
iptables -A OUTPUT -m state --state ESTABLISHED,RELATED -j ACCEPT
# Upstream DNS for dnsmasq: Docker's embedded resolver on the egress network.
iptables -A OUTPUT -p udp --dport 53 -d 127.0.0.11 -j ACCEPT
iptables -A OUTPUT -p tcp --dport 53 -d 127.0.0.11 -j ACCEPT

# Forwarded traffic from the internal network.
iptables -A FORWARD -m state --state ESTABLISHED,RELATED -j ACCEPT
for private in 10.0.0.0/8 172.16.0.0/12 192.168.0.0/16 169.254.0.0/16 100.64.0.0/10; do
  iptables -A FORWARD -i "$INTERNAL_IF" -d "$private" -j LOG --log-prefix "egress-deny-private: " --log-level 4
  iptables -A FORWARD -i "$INTERNAL_IF" -d "$private" -j DROP
done
for r in $ranges $ips; do
  iptables -A FORWARD -i "$INTERNAL_IF" -o "$EGRESS_IF" -p tcp -d "$r" --dport 443 -j ACCEPT
done
iptables -A FORWARD -i "$INTERNAL_IF" -m limit --limit 5/min -j LOG --log-prefix "egress-drop: "

# Gateway's own HTTPS (only to the allowlist) and HTTPS to the same addresses for its own needs.
for r in $ranges $ips; do
  iptables -A OUTPUT -p tcp -d "$r" --dport 443 -j ACCEPT
done

# 4. DNS for the internal network.
# DNS exfiltration control: only the allowlisted domains resolve. Every other name is refused,
# so no query can carry data to an arbitrary zone.
dns_args=""
for d in $DNS_DOMAINS; do dns_args="$dns_args --server=/$d/127.0.0.11"; done
# shellcheck disable=SC2086
dnsmasq --keep-in-foreground --no-resolv --no-hosts --bind-interfaces \
  --listen-address="$INT_IP" $dns_args --log-facility=- &

echo "egress-gateway: policy applied (ranges: $(echo "$ranges" | wc -l), addresses: $(echo $ips | wc -w))"
wait
