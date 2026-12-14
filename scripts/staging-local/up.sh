#!/usr/bin/env bash
# Bring up the GestiaPH local staging stack on the CURRENT kubectl context.
#
# Safety rules (enforced below):
#   - refuses unless the context is orbstack, k3d-* or kind-*;
#   - refuses unless the API server host is loopback (localhost, 127.0.0.1, 0.0.0.0, [::1]) or *.orb.local;
#   - only touches namespace gestiaph-staging, and only if that namespace is owned by this script or absent;
#   - never touches Docker Compose volumes, remote clusters, or PVCs outside gestiaph-staging.
#
# Usage: scripts/staging-local/up.sh [--skip-build]
#   --skip-build  reuse gestiaph-api:local and gestiaph-web:local already on the machine.
set -euo pipefail

NS="gestiaph-staging"
OWNER_KEY="gestiaph.co/owner"
OWNER_VALUE="staging-local"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OVERLAY="${REPO_ROOT}/infra/deploy/overlays/local-staging"

die() {
  echo "up.sh: $*" >&2
  exit 1
}

usage() {
  sed -n '2,12p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
}

SKIP_BUILD=0
for arg in "$@"; do
  case "$arg" in
    --skip-build) SKIP_BUILD=1 ;;
    -h | --help) usage; exit 0 ;;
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

echo "up.sh: context=$CTX server=$SERVER namespace=$NS"

if [[ "$SKIP_BUILD" -eq 0 ]]; then
  command -v docker >/dev/null 2>&1 || die "docker is required to build images (or pass --skip-build)"
  docker build -f "${REPO_ROOT}/apps/api/Dockerfile" -t gestiaph-api:local "$REPO_ROOT"
  docker build -f "${REPO_ROOT}/apps/web/Dockerfile" -t gestiaph-web:local "$REPO_ROOT"
fi

# Make the locally built images visible to the cluster's container runtime.
case "$CTX" in
  orbstack)
    # OrbStack's Kubernetes shares the Docker image store, so nothing to import (expected, not verified here).
    ;;
  k3d-*)
    command -v k3d >/dev/null 2>&1 || die "k3d is required to import images into $CTX"
    k3d image import gestiaph-api:local gestiaph-web:local -c "${CTX#k3d-}"
    ;;
  kind-*)
    command -v kind >/dev/null 2>&1 || die "kind is required to load images into $CTX"
    kind load docker-image gestiaph-api:local gestiaph-web:local --name "${CTX#kind-}"
    ;;
esac

if kubectl get namespace "$NS" >/dev/null 2>&1; then
  owner="$(kubectl get namespace "$NS" -o jsonpath='{.metadata.labels.gestiaph\.co/owner}')"
  [[ "$owner" == "$OWNER_VALUE" ]] || die "namespace $NS exists and was not created by this script; refusing"
else
  kubectl create namespace "$NS"
  kubectl label namespace "$NS" "${OWNER_KEY}=${OWNER_VALUE}" app.kubernetes.io/part-of=gestiaph --overwrite
fi

# Secrets are created out of band with synthetic values (see docs/ops/runbook-staging-local.md). Never in Git.
missing=0
for secret in gestiaph-db-secrets gestiaph-api-secrets gestiaph-migrate-secrets; do
  if ! kubectl -n "$NS" get secret "$secret" >/dev/null 2>&1; then
    echo "up.sh: missing secret $secret in $NS (create it as the runbook describes)" >&2
    missing=1
  fi
done
[[ "$missing" -eq 0 ]] || exit 1

# Preflight: the keys must exist, not only the Secrets. The API connects as gestiaph_api (DATABASE_URL, P0 G-TENANT),
# the migrate Job as gestiaph_owner (MIGRATE_DATABASE_URL), and the db pod needs the login password to create gestiaph_api.
require_key() {
  local secret="$1" key="$2" value
  value="$(kubectl -n "$NS" get secret "$secret" -o "jsonpath={.data.${key}}" 2>/dev/null || true)"
  if [[ -z "$value" ]]; then
    echo "up.sh: secret $secret in $NS has no key $key (see docs/ops/runbook-staging-local.md, section 4)" >&2
    missing=1
  fi
}
require_key gestiaph-db-secrets POSTGRES_PASSWORD
require_key gestiaph-db-secrets POSTGRES_OWNER_PASSWORD
require_key gestiaph-db-secrets POSTGRES_API_PASSWORD
require_key gestiaph-db-secrets POSTGRES_AUTH_PASSWORD
require_key gestiaph-api-secrets AUTH_DATABASE_URL
require_key gestiaph-api-secrets DATABASE_URL
# The outbox relay is off in gestiaph-api-config (OUTBOX_RELAY_ENABLED=false) until every produced event
# family has a consumer; the key is required as soon as it is enabled (and by the platform outbox relay).
require_key gestiaph-api-secrets RELAY_DATABASE_URL
require_key gestiaph-migrate-secrets MIGRATE_DATABASE_URL
[[ "$missing" -eq 0 ]] || exit 1

# Owner-role bootstrap files, same sources as compose.yaml (dev) so both environments create the same role.
kubectl -n "$NS" create configmap gestiaph-db-init \
  --from-file=10-owner-role.sh="${REPO_ROOT}/infra/postgres/init/10-owner-role.sh" \
  --from-file=owner-bootstrap.sql="${REPO_ROOT}/infra/postgres/sql/owner-bootstrap.sql" \
  --dry-run=client -o yaml | kubectl -n "$NS" apply -f -

# The migrate Job is immutable once run, so delete it before applying to run migrations on every up.
kubectl -n "$NS" delete job migrate --ignore-not-found
kubectl apply -k "$OVERLAY"

kubectl -n "$NS" rollout status statefulset/db --timeout=180s
# backoffLimit lets migrate retry until db accepts connections.
kubectl -n "$NS" wait --for=condition=complete job/migrate --timeout=600s
kubectl -n "$NS" rollout status deployment/api --timeout=300s
kubectl -n "$NS" rollout status deployment/web --timeout=180s

echo "up.sh: staging-local is up in $NS on $CTX."
echo "up.sh: open the web app with: kubectl -n $NS port-forward svc/web 8080:80  (then http://localhost:8080)"
