#!/usr/bin/env bash
# Install, start, stop or remove the GestiaPH self-hosted GitHub Actions runner on macOS.
#
# Usage:
#   scripts/ops/self-hosted-runner.sh install   # downloads the runner and registers it (asks for the token)
#   scripts/ops/self-hosted-runner.sh start
#   scripts/ops/self-hosted-runner.sh stop
#   scripts/ops/self-hosted-runner.sh status
#   scripts/ops/self-hosted-runner.sh remove    # unregisters (asks for a removal token)
#
# The registration token is read from the terminal and passed to config.sh. It is never
# written to disk, logs or the repository. Generate it at:
#   https://github.com/jcafeitosa/GestiaPH/settings/actions/runners/new
# The runner runs as the current user, under launchd (svc.sh). Its files live outside the repo.
set -euo pipefail

REPO_URL="https://github.com/jcafeitosa/GestiaPH"
RUNNER_DIR="${GESTIAPH_RUNNER_DIR:-$HOME/actions-runner-gestiaph}"
RUNNER_LABELS="gestiaph,macOS"
RUNNER_NAME="$(hostname -s)-gestiaph"

cmd="${1:-}"
die() { echo "error: $*" >&2; exit 1; }

require_mac() {
  [[ "$(uname -s)" == "Darwin" ]] || die "this script is for macOS"
}

latest_runner_version() {
  curl -fsSL https://api.github.com/repos/actions/runner/releases/latest \
    | python3 -c 'import sys,json; print(json.load(sys.stdin)["tag_name"].lstrip("v"))'
}

install_runner() {
  require_mac
  [[ ! -f "$RUNNER_DIR/config.sh" ]] || die "already installed in $RUNNER_DIR; run 'remove' first to re-register"
  local arch="osx-x64"
  [[ "$(uname -m)" == "arm64" ]] && arch="osx-arm64"
  local version
  version="$(latest_runner_version)"
  mkdir -p "$RUNNER_DIR"
  echo "Downloading actions-runner $version ($arch) to $RUNNER_DIR"
  curl -fsSL -o "$RUNNER_DIR/runner.tar.gz" \
    "https://github.com/actions/runner/releases/download/v${version}/actions-runner-${arch}-${version}.tar.gz"
  tar -xzf "$RUNNER_DIR/runner.tar.gz" -C "$RUNNER_DIR"
  rm -f "$RUNNER_DIR/runner.tar.gz"

  echo "Paste the registration token from the GitHub page (input hidden), then press Enter:"
  local token=""
  read -r -s token
  echo
  [[ -n "$token" ]] || die "no token given"
  (cd "$RUNNER_DIR" && ./config.sh --unattended --replace \
    --url "$REPO_URL" --token "$token" \
    --name "$RUNNER_NAME" --labels "$RUNNER_LABELS" --work _work)
  unset token

  (cd "$RUNNER_DIR" && ./svc.sh install && ./svc.sh start)
  echo "Installed and started. Check it on GitHub: Settings > Actions > Runners."
}

remove_runner() {
  require_mac
  [[ -f "$RUNNER_DIR/config.sh" ]] || die "not installed in $RUNNER_DIR"
  (cd "$RUNNER_DIR" && { ./svc.sh stop || true; ./svc.sh uninstall || true; })
  echo "Paste the removal token from the GitHub runner page (input hidden), then press Enter:"
  local token=""
  read -r -s token
  echo
  (cd "$RUNNER_DIR" && ./config.sh remove --token "$token")
  unset token
  echo "Removed. You can delete $RUNNER_DIR."
}

case "$cmd" in
  install) install_runner ;;
  start)   (cd "$RUNNER_DIR" && ./svc.sh start) ;;
  stop)    (cd "$RUNNER_DIR" && ./svc.sh stop) ;;
  status)  (cd "$RUNNER_DIR" && ./svc.sh status) ;;
  remove)  remove_runner ;;
  *) sed -n '2,11p' "$0"; exit 2 ;;
esac
