#!/usr/bin/env bash
# Wrapper não interativo do Codex CLI para os agentes do GestiaPH.
#
# Uso:
#   scripts/ai/codex.sh <critical|leader|worker> <arquivo-de-prompt|->
#
# Perfis (modelo padrão; sobrescrevíveis por variável de ambiente):
#   critical  revisões de segurança e arquitetura  CODEX_MODEL_CRITICAL (padrão gpt-5.6-terra)
#   leader    líderes de frente                    CODEX_MODEL_LEADER   (padrão gpt-5.6-terra)
#   worker    workers e especialistas              CODEX_MODEL_WORKER   (padrão gpt-6-luna)
#
# O prompt entra por arquivo ou por stdin (-) e nunca vai na linha de comando.
# A resposta final sai em stdout. Cada chamada grava metadados (sem prompt,
# sem resposta e sem saída bruta do Codex) em CODEX_LOG_DIR, fora do repositório.
# Sandbox padrão read-only; sobrescreva com CODEX_SANDBOX só se a tarefa exigir escrita.
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "uso: $0 <critical|leader|worker> <arquivo-de-prompt|->" >&2
  exit 2
fi

profile="$1"
input="$2"

case "$profile" in
  critical) model="${CODEX_MODEL_CRITICAL:-gpt-5.6-terra}" ;;
  leader)   model="${CODEX_MODEL_LEADER:-gpt-5.6-terra}" ;;
  worker)   model="${CODEX_MODEL_WORKER:-gpt-6-luna}" ;;
  *)
    echo "perfil desconhecido: $profile (use critical, leader ou worker)" >&2
    exit 2
    ;;
esac

sandbox="${CODEX_SANDBOX:-read-only}"
log_dir="${CODEX_LOG_DIR:-${XDG_STATE_HOME:-$HOME/.local/state}/gestiaph/codex}"
mkdir -p "$log_dir"
chmod 700 "$log_dir"

if ! command -v codex >/dev/null 2>&1; then
  echo "codex não encontrado no PATH. Instale o Codex CLI e rode: codex login" >&2
  exit 127
fi

if [[ "$input" == "-" ]]; then
  prompt="$(cat)"
else
  prompt="$(cat -- "$input")"
fi
if [[ -z "$prompt" ]]; then
  echo "prompt vazio" >&2
  exit 2
fi

run_id="$(date -u +%Y%m%dT%H%M%SZ)-${profile}-$$"
out_file="$log_dir/$run_id.last-message.txt"
meta_file="$log_dir/$run_id.meta.json"
raw_file="$(mktemp "${TMPDIR:-/tmp}/codex-raw.XXXXXX")"
trap 'rm -f "$raw_file"' EXIT

prompt_sha="$(printf '%s' "$prompt" | shasum -a 256 | cut -d' ' -f1)"
prompt_bytes="$(printf '%s' "$prompt" | wc -c | tr -d ' ')"
codex_version="$(codex --version 2>/dev/null | head -1 || echo unknown)"
started_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
start_epoch="$(date +%s)"

set +e
printf '%s' "$prompt" | codex exec \
  -m "$model" \
  -s "$sandbox" \
  --ephemeral \
  --skip-git-repo-check \
  -o "$out_file" \
  - >"$raw_file" 2>&1
exit_code=$?
set -e

duration=$(( $(date +%s) - start_epoch ))

# Metadados apenas: sem prompt, sem resposta, sem saída bruta.
printf '{"run_id":"%s","started_at":"%s","profile":"%s","model":"%s","sandbox":"%s","codex_version":"%s","prompt_sha256":"%s","prompt_bytes":%s,"duration_s":%s,"exit_code":%s}\n' \
  "$run_id" "$started_at" "$profile" "$model" "$sandbox" "$codex_version" \
  "$prompt_sha" "$prompt_bytes" "$duration" "$exit_code" >"$meta_file"
chmod 600 "$meta_file"

if [[ $exit_code -ne 0 ]]; then
  echo "codex falhou (exit $exit_code, perfil $profile, modelo $model). Últimas linhas:" >&2
  tail -n 5 "$raw_file" >&2
  exit "$exit_code"
fi

if [[ -s "$out_file" ]]; then
  cat "$out_file"
else
  echo "codex não devolveu resposta final; veja $meta_file" >&2
  exit 1
fi
