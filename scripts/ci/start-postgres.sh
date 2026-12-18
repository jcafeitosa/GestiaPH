#!/usr/bin/env bash
# Starts the CI Postgres superuser with a random per-run password, masked in logs and exported for later steps.
# Replaces the services: block, because a service container gets its environment before any step runs.
# Never prints the password; it goes to GITHUB_ENV only (PGPASSWORD_CI).
#
# Stability: the image is pinned by digest (postgres:19 index, resolved 2026-12-11; bump with the docker manifest),
# the pull is retried, and the container is only trusted after Docker's own healthcheck reports healthy.
# A failed attempt dumps the container logs and inspect state, removes the container, and retries with a new password.
#
# Cache: the image is saved to PG_IMAGE_TAR (a path the workflow caches, keyed by the digest). A cache hit loads it
# without a network pull; a miss pulls and writes the tar for the cache to save.
set -euo pipefail

IMAGE="public.ecr.aws/docker/library/postgres@sha256:4ea94de574c17f0372722806c949757050fbb1cd7648410fe45d6bba275cc00e"
RUN_IMAGE="gestiaph-ci-postgres:19"
NAME="gestiaph-ci-pg"
ATTEMPTS=3
HEALTH_TIMEOUT=90
TAR="${PG_IMAGE_TAR:-${RUNNER_TEMP:-/tmp}/gestiaph-ci-postgres-19.tar}"

pull_with_retry() {
  local attempt
  for attempt in 1 2 3; do
    if docker pull --quiet "$IMAGE" >/dev/null; then return 0; fi
    echo "docker pull failed (attempt $attempt/3), retrying in $((attempt * 5))s" >&2
    sleep $((attempt * 5))
  done
  return 1
}

# Makes RUN_IMAGE available locally: from the cached tar when it loads, otherwise from the registry (then saved).
ensure_image() {
  if [ -s "$TAR" ] && docker load -i "$TAR" >/dev/null 2>&1 && docker image inspect "$RUN_IMAGE" >/dev/null 2>&1; then
    echo "Postgres image loaded from cache"
    return 0
  fi
  echo "Postgres image not cached, pulling by digest"
  pull_with_retry || return 1
  docker tag "$IMAGE" "$RUN_IMAGE"
  docker save -o "$TAR" "$RUN_IMAGE" || echo "::warning::could not save the Postgres image to $TAR"
}

# Returns 0 when Docker's healthcheck reports healthy within HEALTH_TIMEOUT seconds.
wait_healthy() {
  local waited=0 status
  while [ "$waited" -lt "$HEALTH_TIMEOUT" ]; do
    status="$(docker inspect -f '{{.State.Health.Status}}' "$NAME" 2>/dev/null || echo missing)"
    case "$status" in
      healthy) return 0 ;;
      unhealthy) return 1 ;;
    esac
    if [ "$(docker inspect -f '{{.State.Running}}' "$NAME" 2>/dev/null || echo false)" != "true" ]; then
      return 1
    fi
    sleep 2
    waited=$((waited + 2))
  done
  return 1
}

dump_failure() {
  echo "::group::Postgres container state and logs (attempt $1)"
  docker inspect -f 'status={{.State.Status}} exit={{.State.ExitCode}} oom={{.State.OOMKilled}} error={{.State.Error}}' "$NAME" 2>/dev/null || true
  docker inspect -f '{{range .State.Health.Log}}{{.Start}} exit={{.ExitCode}} {{.Output}}{{end}}' "$NAME" 2>/dev/null || true
  docker logs "$NAME" 2>&1 | tail -n 200 || true
  echo "::endgroup::"
}

ensure_image || { echo "::error::could not get $IMAGE"; exit 1; }

for attempt in $(seq "$ATTEMPTS"); do
  password="$(openssl rand -hex 24)"
  echo "::add-mask::$password"

  docker rm -f "$NAME" >/dev/null 2>&1 || true
  docker run -d --name "$NAME" \
    --pull=never \
    -e POSTGRES_USER=gestiaph \
    -e POSTGRES_PASSWORD="$password" \
    -e POSTGRES_DB=gestiaph \
    -p 127.0.0.1:5432:5432 \
    --health-cmd "pg_isready -U gestiaph -d gestiaph" \
    --health-interval 2s \
    --health-timeout 5s \
    --health-retries 30 \
    "$RUN_IMAGE" >/dev/null

  if wait_healthy; then
    echo "PGPASSWORD_CI=$password" >> "$GITHUB_ENV"
    echo "Postgres healthy on attempt $attempt/$ATTEMPTS"
    exit 0
  fi

  echo "::warning::Postgres not healthy on attempt $attempt/$ATTEMPTS"
  dump_failure "$attempt"
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  sleep $((attempt * 5))
done

echo "::error::Postgres did not become healthy after $ATTEMPTS attempts"
exit 1
