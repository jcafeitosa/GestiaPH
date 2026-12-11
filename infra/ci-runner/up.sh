#!/bin/sh
# Starts the Plan B runner on the Mac. The PAT is read from the macOS Keychain, never from a file.
#
# One-time setup (Keychain item, expiry stored in the item's comment, max 30 days ahead):
#   security add-generic-password -U -s gestiaph-ci-runner-pat -a jcafeitosa \
#     -j "expires=2027-01-09" -w '<fine-grained token>'
set -eu
cd "$(dirname "$0")"

pat=$(security find-generic-password -s gestiaph-ci-runner-pat -a jcafeitosa -w)
expires=$(security find-generic-password -s gestiaph-ci-runner-pat -a jcafeitosa -j 2>/dev/null \
  | sed -n 's/.*expires=\([0-9-]*\).*/\1/p' | head -n1)
[ -n "$expires" ] || { echo "up.sh: Keychain item has no expires=YYYY-MM-DD comment" >&2; exit 1; }

now=$(date -u +%s)
exp=$(date -u -j -f %Y-%m-%d "$expires" +%s 2>/dev/null || date -u -d "$expires" +%s)
if [ "$exp" -le "$now" ]; then
  echo "up.sh: the PAT expired on $expires. Rotate it in GitHub and update the Keychain item." >&2; exit 1
fi
if [ $(( (exp - now) / 86400 )) -gt 30 ]; then
  echo "up.sh: the PAT expiry $expires is more than 30 days away. Rotate it so the window stays at 30 days." >&2; exit 1
fi

GITHUB_PAT="$pat" docker compose -f compose.yaml up -d
unset pat
echo "Runner started. Next: infra/ci-runner/test-egress.sh"
