#!/bin/bash
set -euo pipefail
SRC=$(cd "$(dirname "$0")" && pwd)

DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
  qemu-system-x86 qemu-utils cloud-image-utils jq
install -d -m 755 /opt/gestiaph-ci /var/lib/gestiaph-ci /var/lib/gestiaph-ci/images
install -d -m 700 /etc/gestiaph-ci /var/lib/gestiaph-ci/vms
install -m 755 "$SRC"/net.sh "$SRC"/slot.sh "$SRC"/build-image.sh "$SRC"/guest-boot.sh "$SRC"/probe.sh "$SRC"/provision-image.sh "$SRC"/job-guard.sh "$SRC"/github-token.sh "$SRC"/preboot-slot.sh "$SRC"/slot-lib.sh /opt/gestiaph-ci/
[ -e /etc/gestiaph-ci/config ] || install -m 644 "$SRC/config" /etc/gestiaph-ci/config
install -m 644 "$SRC"/gestiaph-ci.slice "$SRC"/gestiaph-ci-*.service "$SRC"/gestiaph-ci-*.timer /etc/systemd/system/
if [ -d /etc/needrestart/conf.d ]; then install -m 644 "$SRC"/needrestart.conf /etc/needrestart/conf.d/gestiaph-ci.conf; fi
systemctl daemon-reload
