#!/usr/bin/env bash
# Remove the GestiaPH local staging namespace, and only that namespace, on the CURRENT kubectl context.
#
# Safety rules (enforced below):
#   - same context and loopback checks as up.sh (orbstack, k3d-*, kind-*; never remote clusters);
#   - removes gestiaph-staging only when its owner label says up.sh created it;
#   - deleting the namespace also deletes its PVCs (staging Postgres, synthetic data). Nothing else is removed:
#     no PVCs in other namespaces, no Docker Compose volumes, no images.
#
# Usage: scripts/staging-local/down.sh [--yes]
#   --yes  skip the interactive confirmation.
set -euo pipefail

NS="gestiaph-staging"
OWNER_VALUE="staging-local"

die() {
  echo "down.sh: $*" >&2
  exit 1
}

YES=0
for arg in "$@"; do
  case "$arg" in
    --yes) YES=1 ;;
    -h | --help) sed -n '2,11p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) die "unknown argument: $arg" ;;
  esac
done

command -v kubectl >/dev/null 2>&1 || die "kubectl is required"

CTX="$(kubectl config current-context 2>/dev/null)" || die "no current kubectl context"
case "$CTX" in
  orbstack | k3d-* | kind-*) ;;
  *) die "refusing: context '$CTX' is not a local context (expected orbstack, k3d-* or kind-*)" ;;
esac

SERVER="$(kubectl config view --minify -o jsonpath='{.clusters[0].cluster.server}')"
HOST="$(printf '%s' "$SERVER" | sed -E 's#^[a-zA-Z]+://##; s#/.*$##; s#:[0-9]+$##')"
case "$HOST" in
  localhost | 127.0.0.1 | 0.0.0.0 | '[::1]' | *.orb.local | orbstack) ;;
  *) die "refusing: API server host '$HOST' is not loopback" ;;
esac

if ! kubectl get namespace "$NS" >/dev/null 2>&1; then
  echo "down.sh: namespace $NS does not exist on $CTX; nothing to do."
  exit 0
fi

owner="$(kubectl get namespace "$NS" -o jsonpath='{.metadata.labels.gestiaph\.co/owner}')"
[[ "$owner" == "$OWNER_VALUE" ]] || die "namespace $NS was not created by up.sh (owner label is '${owner:-missing}'); refusing"

if [[ "$YES" -eq 0 ]]; then
  if [[ ! -t 0 ]]; then
    die "no TTY for confirmation; re-run with --yes"
  fi
  read -r -p "Delete namespace $NS on context $CTX, including its staging Postgres data? Type '$NS' to confirm: " answer
  [[ "$answer" == "$NS" ]] || die "aborted"
fi

kubectl delete namespace "$NS" --wait=true
echo "down.sh: namespace $NS removed from $CTX."
