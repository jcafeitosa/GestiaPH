#!/usr/bin/env bash
# Testes do roteador scripts/ai/route.sh. Não chama modelo: usa ROUTE_PLAN_ONLY=1
# e um `omp` falso que devolve só o JSON de uso. Falha de execução conta como falha.
set -uo pipefail
# Ambiente isolado: o teste não herda limites ou chaves do shell de quem roda.
unset ROUTE_SAFETY ROUTE_COOLDOWN_S ROUTE_NIM_HOURLY_BUDGET ROUTE_STATE_DIR NVIDIA_API_KEY

here="$(cd "$(dirname "$0")" && pwd)"
route="$here/route.sh"
work="$(mktemp -d "${TMPDIR:-/tmp}/route-test.XXXXXX")"
trap 'rm -rf "$work"' EXIT
fails=0

# omp falso: `usage --json` com consumo do openai-codex configurável; NIM não aparece em omp.
mkdir -p "$work/mac-bin"
cat > "$work/mac-bin/omp" <<'OMP'
#!/usr/bin/env bash
if [[ "${1:-}" == "usage" ]]; then
  cat <<JSON
{"reports":[
 {"provider":"openai-codex","metadata":{"allowed":true,"limitReached":false},"limits":[{"amount":{"usedFraction":${FAKE_CODEX_USED:-0.10}}}]},
 {"provider":"anthropic","metadata":{"allowed":true,"limitReached":false},"limits":[{"amount":{"usedFraction":0.10}}]}
]}
JSON
  exit 0
fi
exit 0
OMP
chmod +x "$work/mac-bin/omp"

# Nuvem: PATH sem omp, só com python3 e utilitários básicos.
mkdir -p "$work/cloud-bin"
ln -sf "$(command -v python3)" "$work/cloud-bin/python3"
for tool in bash date cat mktemp chmod mkdir rm dirname sed awk grep tr cut; do
  t="$(command -v "$tool" 2>/dev/null || true)"
  [[ -n "$t" ]] && ln -sf "$t" "$work/cloud-bin/$tool"
done

check() {  # check <nome> <esperado> <obtido>
  if [[ "$2" == "$3" ]]; then
    echo "ok   $1"
  else
    echo "FAIL $1: esperado '$2', obtido '$3'"
    fails=$((fails + 1))
  fi
}

# Devolve o plano, ou a palavra ERRO_EXECUCAO se o roteador falhar. Nunca mascara a falha.
run_plan() {  # run_plan <env...> -- <papel>
  local out code
  out="$(env ROUTE_PLAN_ONLY=1 "$@" 2>"$work/err")"
  code=$?
  if [[ $code -ne 0 ]]; then
    echo "ERRO_EXECUCAO(exit $code)"
  else
    echo "$out"
  fi
}

plan_mac() {  # plan_mac <papel> [FAKE_CODEX_USED]
  run_plan PATH="$work/mac-bin:$PATH" \
    ROUTE_SAFETY=0.70 ROUTE_STATE_DIR="$work/state-mac-$RANDOM" FAKE_CODEX_USED="${2:-0.10}" \
    "$route" "$1" - <<<"teste"
}

plan_cloud() {  # plan_cloud <papel>
  run_plan PATH="$work/cloud-bin" NVIDIA_API_KEY=test-only \
    ROUTE_STATE_DIR="$work/state-cloud-$RANDOM" \
    "$route" "$1" - <<<"teste"
}

first() { echo "${1%% *}"; }
has_lane() { case " $1 " in *" $2 "*) echo 1 ;; *) echo 0 ;; esac; }

# Primazia: codex-luna (0,50 de consumo) continua na frente do NIM (0,00, sem registro local).
check "mac worker plano completo (primaria, depois NIM e demais)" \
  "codex-luna nim-lightning cli-luna codex-luna5" "$(plan_mac worker 0.50)"
check "mac critical primario gpt-6.2-sol na frente" "codex-sol" "$(first "$(plan_mac critical 0.50)")"
check "mac leader primario gpt-6.1-terra na frente" "codex-terra" "$(first "$(plan_mac leader 0.50)")"

# Primário acima da margem: sai do plano e a próxima elegível (NIM, sem consumo) assume.
p="$(plan_mac worker 0.90)"
check "mac primario acima da margem sai do plano" "0" "$(has_lane "$p" codex-luna)"
check "mac primario acima da margem: proxima elegivel e NIM" "nim-lightning" "$(first "$p")"

# Nuvem sem omp: NIM é a única lane, nenhum cli-.
check "nuvem worker plano completo so NIM" "nim-lightning" "$(plan_cloud worker)"
check "nuvem critical so NIM" "nim-lightning" "$(plan_cloud critical)"
check "nuvem review so NIM" "nim-vl" "$(plan_cloud review)"

# Claude nunca aparece em nenhum plano, nem com sufixo de modelo.
for role in critical leader worker review; do
  for plan in "$(plan_mac "$role")" "$(plan_cloud "$role")"; do
    case "$plan" in ERRO_EXECUCAO*) echo "FAIL erro de execucao no papel $role"; fails=$((fails + 1)); continue ;; esac
    case " $plan " in
      *" claude"*) echo "FAIL claude apareceu no plano de $role: $plan"; fails=$((fails + 1)) ;;
    esac
  done
done
echo "ok   claude fora de todos os planos"

# Margem zero: nenhuma lane elegível, saída 75 (caminho normal, sem ROUTE_PLAN_ONLY).
set +e
env PATH="$work/mac-bin:$PATH" ROUTE_SAFETY=0 ROUTE_STATE_DIR="$work/state-75" \
  "$route" worker - <<<"teste" >/dev/null 2>&1
code=$?
set -e
check "margem zero sai com 75" "75" "$code"

if [[ "$fails" -ne 0 ]]; then
  echo "$fails teste(s) falharam"
  exit 1
fi
echo "todos os testes do roteador passaram"
