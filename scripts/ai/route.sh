#!/usr/bin/env bash
# Roteador de modelos do GestiaPH: distribui a carga entre Claude, Codex (openai-codex)
# e NVIDIA NIM antes de bater no limite de cada provedor.
#
# Uso:
#   scripts/ai/route.sh <critical|leader|worker|review> <arquivo-de-prompt|->
#
# Como escolhe (proativo, não só fallback):
#   1. Lê `omp usage --json` (consumo por janela e por conta).
#   2. Descarta lanes cujo provedor passou da margem ROUTE_SAFETY (padrão 0.70)
#      em qualquer janela, ou que estão bloqueados ou em cooldown.
#   3. Entre as elegíveis da cadeia do papel, escolhe a de menor consumo.
#      Em empate, vale a ordem da cadeia.
#   4. Se a chamada falhar, coloca a lane em cooldown (ROUTE_COOLDOWN_S) e tenta a próxima.
#
# Saída: a resposta final em stdout. Exit 75 quando nenhum provedor está abaixo da margem.
# Registro por chamada (sem prompt nem resposta) em ROUTE_STATE_DIR (fora do repositório).
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "uso: $0 <critical|leader|worker|review> <arquivo-de-prompt|->" >&2
  exit 2
fi

role="$1"
input="$2"
safety="${ROUTE_SAFETY:-0.70}"
cooldown_s="${ROUTE_COOLDOWN_S:-1800}"
state="${ROUTE_STATE_DIR:-${XDG_STATE_HOME:-$HOME/.local/state}/gestiaph/route}"
mkdir -p "$state"
chmod 700 "$state"

# Cadeia de lanes por papel, em ordem de preferência. Os modelos Codex vêm do omp (openai-codex).
case "$role" in
  critical) chain="codex-sol cli-sol claude codex-terra nim-nemotron" ;;
  leader)   chain="codex-terra cli-terra claude codex-sol nim-nemotron" ;;
  worker)   chain="codex-luna cli-luna nim-nemotron claude codex-luna5" ;;
  review)   chain="codex-luna5 claude cli-luna nim-nemotron" ;;
  *)
    echo "papel desconhecido: $role (use critical, leader, worker ou review)" >&2
    exit 2
    ;;
esac

if [[ "$input" == "-" ]]; then
  prompt="$(cat)"
else
  prompt="$(cat -- "$input")"
fi
if [[ -z "$prompt" ]]; then
  echo "prompt vazio" >&2
  exit 2
fi

run_id="$(date -u +%Y%m%dT%H%M%SZ)-${role}-$$"
tmp="$(mktemp -d "${TMPDIR:-/tmp}/route.XXXXXX")"
trap 'rm -rf "$tmp"' EXIT
prompt_file="$tmp/prompt.txt"
printf '%s' "$prompt" > "$prompt_file"

usage_json="$tmp/usage.json"
omp usage --json > "$usage_json" 2>/dev/null || echo '{"reports":[]}' > "$usage_json"

# Seleção: ordem das lanes elegíveis (menor consumo primeiro) e estado de cooldown.
plan="$(python3 - "$usage_json" "$chain" "$safety" "$state/cooldown.json" <<'PY'
import json, os, sys, time

usage_path, chain_s, safety_s, cool_path = sys.argv[1:5]
chain = chain_s.split()
safety = float(safety_s)
now = time.time()

def provider_of(lane):
    if lane.startswith("codex-") or lane.startswith("cli-"):
        return "openai-codex"
    if lane == "claude":
        return "anthropic"
    if lane.startswith("nim-"):
        return "openrouter"
    return "unknown"

try:
    usage = json.load(open(usage_path))
except Exception:
    usage = {"reports": []}

# Consumo por provedor: a melhor conta não bloqueada, medido pela janela mais cheia dela.
accounts = {}
for rep in usage.get("reports", []):
    prov = rep.get("provider")
    md = rep.get("metadata", {}) or {}
    fracs = [l.get("amount", {}).get("usedFraction") for l in rep.get("limits", [])]
    fracs = [f for f in fracs if isinstance(f, (int, float))]
    worst = max(fracs) if fracs else None
    blocked = bool(md.get("limitReached")) or md.get("allowed") is False or (worst is not None and worst >= 1.0)
    accounts.setdefault(prov, []).append((worst, blocked))

prov_util, prov_blocked = {}, {}
for prov, accs in accounts.items():
    free = [w for (w, b) in accs if not b and w is not None]
    prov_blocked[prov] = all(b for (_, b) in accs)
    prov_util[prov] = min(free) if free else None

try:
    cool = json.load(open(cool_path))
except Exception:
    cool = {}

eligible = []
for idx, lane in enumerate(chain):
    if cool.get(lane, 0) > now:
        continue
    prov = provider_of(lane)
    if prov_blocked.get(prov, False):
        continue
    u = prov_util.get(prov)
    if u is None:
        u = 0.5  # sem dado de consumo: assume meio caminho e confia no cooldown por falha
    if u >= safety:
        continue
    eligible.append((u, idx, lane))

eligible.sort()
print(" ".join(lane for (_, _, lane) in eligible))
PY
)"

if [[ -z "$plan" ]]; then
  echo "nenhum provedor do papel '$role' está abaixo da margem de ${safety} agora. Aguarde o reset ou use um subagente Claude." >&2
  exit 75
fi

record_failure() {
  python3 - "$state/cooldown.json" "$1" "$cooldown_s" <<'PY'
import json, os, sys, time
path, lane, secs = sys.argv[1], sys.argv[2], float(sys.argv[3])
try:
    cool = json.load(open(path))
except Exception:
    cool = {}
cool[lane] = time.time() + secs
json.dump(cool, open(path, "w"))
PY
}

record_usage() {
  # Uma linha por tentativa: lane, provedor, resultado. Sem prompt nem resposta.
  printf '{"ts":"%s","run_id":"%s","role":"%s","lane":"%s","ok":%s}\n' \
    "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$run_id" "$role" "$1" "$2" >> "$state/usage.jsonl"
  chmod 600 "$state/usage.jsonl"
}

run_omp() {
  # omp sem ferramentas e sem sessão salva; o prompt entra pelo stdin.
  omp -p --model "$1" --no-session --no-tools --no-extensions < "$prompt_file" > "$2" 2> "$2.err"
}

run_codex() {
  codex exec -m "$1" -s read-only --ephemeral --skip-git-repo-check -o "$2" - < "$prompt_file" > "$2.raw" 2>&1
}

run_lane() {
  local lane="$1" out="$2"
  case "$lane" in
    codex-sol)    run_omp openai-codex/gpt-6.2-sol "$out" ;;
    cli-sol)      run_codex gpt-6.2-sol "$out" ;;
    cli-terra)    run_codex gpt-6.1-terra "$out" ;;
    cli-luna)     run_codex gpt-6-luna "$out" ;;
    codex-terra)  run_omp openai-codex/gpt-6.1-terra "$out" ;;
    codex-luna)   run_omp openai-codex/gpt-6-luna "$out" ;;
    codex-luna5)  run_omp openai-codex/gpt-5.6-luna "$out" ;;
    nim-nemotron) run_omp nvidia/nemotron-3-super-120b-a12b "$out" ;;
    claude)       claude -p < "$prompt_file" > "$out" 2> "$out.err" ;;
    *) echo "lane desconhecida: $lane" >&2; return 2 ;;
  esac
}

chosen=""
attempts=0
for lane in $plan; do
  attempts=$((attempts + 1))
  out="$tmp/out-$lane.txt"
  set +e
  run_lane "$lane" "$out"
  code=$?
  set -e
  if [[ $code -eq 0 && -s "$out" ]]; then
    record_usage "$lane" true
    chosen="$lane"
    cat "$out"
    break
  fi
  record_usage "$lane" false
  record_failure "$lane"
  echo "lane $lane falhou (exit $code); tentando a próxima." >&2
done

# Metadados da decisão: sem prompt, sem resposta.
printf '{"run_id":"%s","role":"%s","plan":"%s","chosen":"%s","attempts":%s}\n' \
  "$run_id" "$role" "$plan" "$chosen" "$attempts" > "$state/$run_id.meta.json"
chmod 600 "$state/$run_id.meta.json"

if [[ -z "$chosen" ]]; then
  echo "todas as lanes do papel '$role' falharam. Veja $state/usage.jsonl." >&2
  exit 1
fi
