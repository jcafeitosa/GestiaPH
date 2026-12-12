#!/bin/bash
# Runs as root only for the default route, then drops to the `runner` user for jobs.
# The runner gets a one-use registration token from the registrar, never the PAT.
set -euo pipefail

# All internet traffic leaves through the egress gateway (the only route out).
command -v ip >/dev/null || { echo 'runner: iproute2 missing in the runner image' >&2; exit 1; }
ip route replace default via 172.28.0.2

for _ in $(seq 1 60); do
  [ -s /regtok/token ] && break
  sleep 5
done
[ -s /regtok/token ] || { echo "runner: no registration token from the registrar" >&2; exit 1; }
token=$(cat /regtok/token)
rm -f /regtok/token

su -s /bin/bash runner -c "cd /home/runner && ./config.sh --unattended --ephemeral --replace \
  --url '$RUNNER_REPO_URL' --token '$token' --labels '$RUNNER_LABELS' \
  --name '$RUNNER_NAME_PREFIX-$(hostname)' --disableupdate && exec ./run.sh"
