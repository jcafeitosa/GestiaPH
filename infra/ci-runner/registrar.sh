#!/bin/sh
# Registrar: the ONLY container that holds the GitHub PAT. It exchanges the PAT for a
# repository registration token (valid 1 hour, single use) and writes it to the shared
# `regtok` volume. The runner reads the token once, deletes the file, and never sees the PAT.
# The PAT never enters the runner's environment, so no job step can read it from /proc.
set -eu

API="https://api.github.com/repos/jcafeitosa/GestiaPH/actions/runners/registration-token"
DIR=/regtok
mkdir -p "$DIR"

while :; do
  if [ ! -s "$DIR/token" ]; then
    tok=$(curl -fsS --max-time 30 -X POST \
      -H "Authorization: Bearer ${GITHUB_PAT:?}" \
      -H "Accept: application/vnd.github+json" "$API" \
      | sed -n 's/.*"token": *"\([^"]*\)".*/\1/p')
    if [ -n "$tok" ]; then
      printf '%s' "$tok" > "$DIR/token.tmp"
      mv "$DIR/token.tmp" "$DIR/token"
      echo "registrar: token issued $(date -u +%FT%TZ)"
    fi
    unset tok
  fi
  sleep 15
done
