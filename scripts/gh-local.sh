#!/usr/bin/env bash
# Roda os workflows de .github/workflows neste Mac com nektos/act. Ver docs/ops/gha-local.md.
#
#   bun run gha:local                                  lista jobs de todos os workflows
#   bun run gha:local -- run -w ci.yml -j api          roda um job
#   bun run gha:local -- run -w ci.yml                 roda todos os jobs do workflow
#   bun run gha:local -- validate -w ci.yml            actionlint + dry-run dos jobs de um workflow
#                                                      (sem -w demora >15 min: act resolve actions pela rede)
#
# Opções de run: -w <arquivo.yml>, -j <job-id>, -e <evento> (padrão push).
set -euo pipefail

cd "$(dirname "$0")/.."

die() { echo "gha-local: $*" >&2; exit 1; }

command -v act >/dev/null 2>&1 || die "act não instalado (brew install act)"
command -v docker >/dev/null 2>&1 || die "docker CLI não encontrado (OrbStack deve estar rodando)"

# act falha dentro de git worktree (core.repositoryformatversion / worktreeConfig). Use um clone.
if [ "$(git rev-parse --git-dir)" != "$(git rev-parse --git-common-dir)" ]; then
  die "rode a partir de um clone do repositório, não de git worktree (ver docs/ops/gha-local.md)"
fi

# Os jobs publicam portas em 127.0.0.1 e montam o socket do Docker. No OrbStack o socket fica no HOME.
socket="$HOME/.orbstack/run/docker.sock"
common=()
if [ -z "${DOCKER_HOST:-}" ] && [ -S "$socket" ]; then
  export DOCKER_HOST="unix://$socket"
  common+=(--container-daemon-socket "$socket")
fi

if [ ! -f .secrets ]; then
  cp .secrets.example .secrets
  echo "gha-local: .secrets criado a partir de .secrets.example (valores falsos)" >&2
fi
common+=(--secret-file .secrets)

cmd="${1:-list}"
[ $# -gt 0 ] && shift

workflow=""
job=""
event="push"
while [ $# -gt 0 ]; do
  case "$1" in
    -w) workflow="$2"; shift 2 ;;
    -j) job="$2"; shift 2 ;;
    -e) event="$2"; shift 2 ;;
    *) die "opção desconhecida: $1" ;;
  esac
done

wf_args=()
if [ -n "$workflow" ]; then
  [ -f ".github/workflows/$workflow" ] || die "workflow inexistente: .github/workflows/$workflow"
  wf_args=(-W ".github/workflows/$workflow")
fi
job_args=()
if [ -n "$job" ]; then job_args=(-j "$job"); fi

case "$cmd" in
  list)
    for f in .github/workflows/*.yml; do
      if [ -n "$workflow" ] && [ "$(basename "$f")" != "$workflow" ]; then continue; fi
      act -l -W "$f" ${common[@]+"${common[@]}"}
    done
    ;;
  run)
    # Os jobs sobem Postgres, MQTT e S3 próprios nas portas 5432, 8883 e 8333: duplicam o compose e colidem com ele.
    running="$(docker ps -q --filter label=com.docker.compose.project=gestiaph)"
    if [ -n "$running" ] && [ "${GHA_LOCAL_FORCE:-0}" != "1" ]; then
      die "o stack gestiaph está de pé; os jobs criariam cópias de Postgres/MQTT/S3. Pare com 'docker compose stop' ou rode com GHA_LOCAL_FORCE=1."
    fi
    mkdir -p .act/logs
    log=".act/logs/$(date +%Y%m%d-%H%M%S)-${job:-all}.log"
    echo "gha-local: log em $log" >&2
    set +e
    act "$event" ${wf_args[@]+"${wf_args[@]}"} ${job_args[@]+"${job_args[@]}"} ${common[@]+"${common[@]}"} 2>&1 | tee "$log"
    status=${PIPESTATUS[0]}
    set -e
    exit "$status"
    ;;
  validate)
    # Achados do actionlint são reportados e não escondidos; o dry-run roda mesmo assim e o rc final soma os dois.
    rc=0
    lint_files=(.github/workflows/*.yml)
    if [ -n "$workflow" ]; then lint_files=(".github/workflows/$workflow"); fi
    if command -v actionlint >/dev/null 2>&1; then
      actionlint "${lint_files[@]}" || rc=$?
    else
      echo "gha-local: actionlint ausente, pulando (brew install actionlint)" >&2
    fi
    for f in .github/workflows/*.yml; do
      if [ -n "$workflow" ] && [ "$(basename "$f")" != "$workflow" ]; then continue; fi
      # container-publish e runner-smoke só disparam por workflow_dispatch/workflow_call; o resto por push.
      ev=push
      case "$(basename "$f")" in
        container-publish.yml|runner-smoke.yml) ev=workflow_dispatch ;;
      esac
      echo "gha-local: dry-run de $f ($ev)" >&2
      act "$ev" -W "$f" -n --pull=false ${common[@]+"${common[@]}"} || rc=$?
    done
    exit "$rc"
    ;;
  *)
    die "comando desconhecido: $cmd (use list, run ou validate)"
    ;;
esac
