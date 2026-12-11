#!/usr/bin/env bash
# Testes do roteador scripts/ai/route.sh. Não chama modelo: usa ROUTE_PLAN_ONLY=1
# e um `omp` falso que devolve só o JSON de uso.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
route="$here/route.sh"
work="$(mktemp -d "${TMPDIR:-/tmp}/route-test.XXXXXX")"
trap 'rm -rf "$work"' EXIT
fails=0

# omp falso: `usage --json` com consumo configurável por variável de ambiente.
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

# Nuvem: PATH sem omp, só com python3 e os utilitários básicos.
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

plan_mac() {  # plan_mac <papel> [FAKE_CODEX_USED]
  PATH="$work/mac-bin:$PATH" ROUTE_PLAN_ONLY=1 ROUTE_SAFETY="${ROUTE_SAFETY:-0.70}" \
    ROUTE_STATE_DIR="$work/state-mac-$RANDOM" FAKE_CODEX_USED="${2:-0.10}" \
    "$route" "$1" - <<<"teste" 2>/dev/null || true
}

plan_cloud() {  # plan_cloud <papel>
  PATH="$work/cloud-bin" ROUTE_PLAN_ONLY=1 NVIDIA_API_KEY=test-only \
    ROUTE_STATE_DIR="$work/state-cloud-$RANDOM" \
    "$route" "$1" - <<<"teste" 2>/dev/null || true
}

first() { echo "${1%% *}"; }

# Mac: o primário vai na frente mesmo com NIM com consumo estimado zero.
check "mac worker primario gpt-6-luna" "codex-luna" "$(first "$(plan_mac worker)")"
check "mac critical primario gpt-6.2-sol" "codex-sol" "$(first "$(plan_mac critical)")"
check "mac leader primario gpt-6.1-terra" "codex-terra" "$(first "$(plan_mac leader)")"

# Mac: primário acima da margem sai da frente; o roteador escolhe a próxima elegível.
p="$(plan_mac worker 0.90)"
has_lane() { case " $1 " in *" $2 "*) echo 1 ;; *) echo 0 ;; esac; }
check "mac primario acima da margem sai da frente" "0" "$(has_lane "$p" codex-luna)"
check "mac primario acima da margem: plano nao vazio" "1" "$([[ -n "$p" ]] && echo 1 || echo 0)"

# Nuvem sem omp: NIM primeiro.
check "nuvem worker NIM primeiro" "nim-lightning" "$(first "$(plan_cloud worker)")"
check "nuvem critical NIM primeiro" "nim-lightning" "$(first "$(plan_cloud critical)")"
case " $(plan_cloud worker) $(plan_cloud critical) " in
  *" cli-"*) echo "FAIL nuvem: lane cli- apareceu sem medição de cota"; fails=$((fails + 1)) ;;
  *) echo "ok   nuvem sem lane cli- (sem medição de cota)" ;;
esac

# Claude nunca aparece no plano.
for role in critical leader worker review; do
  for plan in "$(plan_mac $role)" "$(plan_cloud $role)"; do
    case " $plan " in
      *" claude "*) echo "FAIL claude apareceu no plano de $role: $plan"; fails=$((fails + 1)) ;;
    esac
  done
done
echo "ok   claude fora de todos os planos"

# Margem zero: nenhuma lane elegível, saída 75.
set +e
PATH="$work/mac-bin:$PATH" ROUTE_PLAN_ONLY=1 ROUTE_SAFETY=0 ROUTE_STATE_DIR="$work/state-75" \
  "$route" worker - <<<"teste" >/dev/null 2>&1
code=$?
set -e
check "margem zero sai com 75" "75" "$code"

if [[ "$fails" -ne 0 ]]; then
  echo "$fails teste(s) falharam"
  exit 1
fi
echo "todos os testes do roteador passaram"
