#!/usr/bin/env bash
# Starts the CI Postgres superuser with a random per-run password, masked in logs and exported for later steps.
# Replaces the services: block, because a service container gets its environment before any step runs.
# Never prints the password; it goes to GITHUB_ENV only (PGPASSWORD_CI).
set -euo pipefail

name="gestiaph-ci-pg"
password="$(openssl rand -hex 24)"
echo "::add-mask::$password"

docker rm -f "$name" >/dev/null 2>&1 || true
docker run -d --name "$name" \
  -e POSTGRES_USER=gestiaph \
  -e POSTGRES_PASSWORD="$password" \
  -e POSTGRES_DB=gestiaph \
  -p 127.0.0.1:5432:5432 \
  postgres:19 >/dev/null

for _ in $(seq 60); do
  if docker exec "$name" pg_isready -U gestiaph -d gestiaph >/dev/null 2>&1; then
    break
  fi
  if [ "$(docker inspect -f '{{.State.Running}}' "$name")" != "true" ]; then
    docker logs "$name" || true
    echo "::error::Postgres container exited before accepting connections"
    exit 1
  fi
  sleep 1
done
docker exec "$name" pg_isready -U gestiaph -d gestiaph >/dev/null

echo "PGPASSWORD_CI=$password" >> "$GITHUB_ENV"
