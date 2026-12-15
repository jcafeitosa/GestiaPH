#!/usr/bin/env bash
# Roteador de modelos do GestiaPH: distribui a carga entre Codex (openai-codex)
# e NVIDIA NIM antes de bater no limite de cada provedor. Claude não está na
# cadeia: sem lane elegível sai com 75 e o subagente Claude é o fallback.
#
# Uso:
#   scripts/ai/route.sh <critical|leader|worker|review> <arquivo-de-prompt|->
#
# Como escolhe (proativo, não só fallback):
#   1. Antes de cada tentativa, lê `omp usage --json` (consumo por janela e por conta).
#   2. Para o provedor openai-codex, usa a conta MAIS carregada não bloqueada: o `codex exec`
#      usa o próprio login e o roteador não consegue dizer qual conta ele usou.
#   3. Descarta lanes cujo provedor passou de ROUTE_SAFETY (padrão 0.70) em alguma janela,
#      está bloqueado, em cooldown, ou sem medição utilizável.
#      NVIDIA NIM não aparece em `omp usage`: a estimativa vem da contagem local de tentativas.
#   4. A lane primária do papel (primeira da cadeia) vai na frente quando elegível. As demais
#      seguem pela de menor consumo; em empate, vale a ordem da cadeia. Sem omp (nuvem), NIM primeiro.
#      Claude não está na cadeia: sem lane elegível sai com 75 e o subagente Claude é o fallback.
#   5. Se a chamada falhar, a lane entra em cooldown (ROUTE_COOLDOWN_S) e o roteador
#      recalcula a elegibilidade com um consumo novo antes de tentar a próxima.
#
# Saída: a resposta final em stdout.
#   exit 75 = nenhum provedor abaixo da margem antes da primeira tentativa.
#   exit 1  = todas as lanes elegíveis falharam.
# Registro por tentativa (sem prompt nem resposta) em ROUTE_STATE_DIR, fora do repositório.
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "uso: $0 <critical|leader|worker|review> <arquivo-de-prompt|->" >&2
  exit 2
fi

role="$1"
input="$2"
safety="${ROUTE_SAFETY:-0.70}"
cooldown_s="${ROUTE_COOLDOWN_S:-1800}"
nim_budget="${ROUTE_NIM_HOURLY_BUDGET:-60}"
state="${ROUTE_STATE_DIR:-${XDG_STATE_HOME:-$HOME/.local/state}/gestiaph/route}"
mkdir -p "$state"
chmod 700 "$state"

# Cadeia de lanes por papel. A primeira é a lane primária: entra na frente quando elegível.
# Claude não faz parte da cadeia: sem lane elegível o roteador sai com 75 e o Claude
# entra como fallback fora do roteador.
case "$role" in
  critical|leader|worker|review) ;;
  *)
    echo "papel desconhecido: $role (use critical, leader, worker ou review)" >&2
    exit 2
    ;;
esac
if command -v omp >/dev/null 2>&1; then
  # Mac: openai-codex via omp é o primário (gpt-6.2-sol para crítico, gpt-6-luna para worker).
  case "$role" in
    critical) chain="codex-sol cli-sol codex-terra nim-lightning" ;;
    leader)   chain="codex-terra cli-terra codex-sol nim-vl" ;;
    worker)   chain="codex-luna cli-luna nim-lightning codex-luna5" ;;
    review)   chain="codex-luna5 cli-luna nim-vl" ;;
  esac
else
  # Nuvem, sem omp: só NVIDIA NIM (API direta). O Codex CLI não entra aqui porque sem omp
  # não há medição de cota para ele, e cota desconhecida não conta como capacidade.
  case "$role" in
    critical) chain="nim-lightning" ;;
    leader)   chain="nim-vl" ;;
    worker)   chain="nim-lightning" ;;
    review)   chain="nim-vl" ;;
  esac
fi
primary="${chain%% *}"

run_id="$(date -u +%Y%m%dT%H%M%SZ)-${role}-$$"
tmp="$(mktemp -d "${TMPDIR:-/tmp}/route.XXXXXX")"
trap 'rm -rf "$tmp"' EXIT
prompt_file="$tmp/prompt.txt"
# Byte a byte: o prompt vai para o arquivo sem passar pelo shell (sem perder quebras de linha).
if [[ "$input" == "-" ]]; then
  cat > "$prompt_file"
else
  cat -- "$input" > "$prompt_file"
fi
if [[ ! -s "$prompt_file" ]]; then
  echo "prompt vazio" >&2
  exit 2
fi
usage_json="$tmp/usage.json"

# Seleção da próxima lane: lê o consumo atual e devolve as elegíveis, da menor para a maior carga.
select_lanes() {
  with_lane_timeout "${ROUTE_USAGE_TIMEOUT_S:-30}" omp usage --json > "$usage_json" 2>/dev/null || echo '{"reports":[]}' > "$usage_json"
  python3 - "$usage_json" "$1" "$safety" "$state/cooldown.json" "$state/usage.jsonl" "$nim_budget" "$primary" <<'PY'
import datetime, json, os, shutil, sys, time

usage_path, remaining_s, safety_s, cool_path, ledger_path, budget_s, primary = sys.argv[1:8]
remaining = remaining_s.split()
safety = float(safety_s)
nim_budget = float(budget_s)
now = time.time()

def provider_of(lane):
    if lane.startswith("codex-") or lane.startswith("cli-"):
        return "openai-codex"
    if lane.startswith("nim-"):
        return "nvidia"
    return "unknown"

# NIM só é candidato se houver como chamá-lo: omp instalado (Mac) ou chave no ambiente (nuvem).
nim_callable = bool(os.environ.get("NVIDIA_API_KEY")) or shutil.which("omp") is not None

def ledger_util(prefix, budget):
    # Conta todas as tentativas enviadas na última hora, inclusive as que falharam.
    try:
        rows = [json.loads(l) for l in open(ledger_path) if l.strip()]
    except Exception:
        rows = []
    cutoff = now - 3600
    n = 0
    for r in rows:
        if not str(r.get("lane", "")).startswith(prefix):
            continue
        try:
            ts = datetime.datetime.strptime(r["ts"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=datetime.timezone.utc).timestamp()
        except Exception:
            continue
        if ts >= cutoff:
            n += 1
    return min(1.0, n / budget)

try:
    usage = json.load(open(usage_path))
except Exception:
    usage = {"reports": []}

# Por conta: consumo da janela mais cheia e bloqueio.
accounts = {}
for rep in usage.get("reports", []):
    prov = rep.get("provider")
    md = rep.get("metadata", {}) or {}
    fracs = [l.get("amount", {}).get("usedFraction") for l in rep.get("limits", [])]
    fracs = [f for f in fracs if isinstance(f, (int, float))]
    worst = max(fracs) if fracs else None
    blocked = bool(md.get("limitReached")) or md.get("allowed") is False or (worst is not None and worst >= 1.0)
    accounts.setdefault(prov, []).append((worst, blocked))

# Por provedor: conservador. Codex usa a conta mais carregada não bloqueada.
prov_util, prov_blocked = {}, {}
for prov, accs in accounts.items():
    prov_blocked[prov] = all(b for (_, b) in accs)
    live = [w for (w, b) in accs if not b]
    if not live or any(w is None for w in live):
        prov_util[prov] = None
    else:
        prov_util[prov] = max(live)

try:
    cool = json.load(open(cool_path))
except Exception:
    cool = {}

eligible = []
for idx, lane in enumerate(remaining):
    if cool.get(lane, 0) > now:
        continue
    prov = provider_of(lane)
    if prov == "nvidia":
        if not nim_callable:
            continue
        u = ledger_util("nim-", nim_budget)
    else:
        if prov_blocked.get(prov, True):
            continue
        u = prov_util.get(prov)
        if u is None:
            continue  # sem medição utilizável: não é capacidade disponível
    if u >= safety:
        continue
    # Primária da cadeia primeiro; entre as demais, a de menor consumo; em empate, a ordem da cadeia.
    eligible.append((0 if lane == primary else 1, u, idx, lane))

eligible.sort()
print(" ".join(lane for (_, _, _, lane) in eligible))
PY
}

record_failure() {
  python3 - "$state/cooldown.json" "$1" "$cooldown_s" <<'PY'
import fcntl, json, os, sys, time
path, lane, secs = sys.argv[1], sys.argv[2], float(sys.argv[3])
with open(path + ".lock", "w") as lock:
    fcntl.flock(lock, fcntl.LOCK_EX)
    try:
        cool = json.load(open(path))
    except Exception:
        cool = {}
    cool[lane] = time.time() + secs
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump(cool, f)
    os.replace(tmp, path)
    fcntl.flock(lock, fcntl.LOCK_UN)
PY
}

record_usage() {
  # Uma linha por tentativa enviada: lane e resultado. Sem prompt nem resposta.
  printf '{"ts":"%s","run_id":"%s","role":"%s","lane":"%s","ok":%s}\n' \
    "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$run_id" "$role" "$1" "$2" >> "$state/usage.jsonl"
  chmod 600 "$state/usage.jsonl"
}

# Teto de tempo por chamada de lane: sem ele, uma lane pendurada bloqueia o fallback
# para sempre. `timeout` no Linux/nuvem, `gtimeout` no Mac (coreutils). Sem nenhum dos
# dois (macOS sem GNU coreutils não tem `timeout`), o teto é imposto por um wrapper
# python3 — já exigido pelo roteador — que mata o grupo do comando ao vencer o prazo
# (SIGTERM, SIGKILL após 5 s) e encaminha ao grupo sinais recebidos (SIGTERM/SIGINT/
# SIGHUP), com a mesma semântica do GNU timeout: sinal encaminhado sem efeito por
# 5 s (ou um segundo sinal) vira SIGKILL no grupo, e neto que ignora o sinal mas
# sobrevive ao líder também é morto — nenhuma lane segue órfã no grupo. O stdin do comando
# é herdado intacto (o wrapper não lê stdin), então o heredoc do `python3 -` do NIM e os
# redirecionamentos de prompt das lanes funcionam igual com ou sem o binário externo.
with_lane_timeout() {
  local secs="$1"; shift
  local t=""
  t="$(command -v timeout || command -v gtimeout || true)"
  if [[ -n "$t" ]]; then
    "$t" --kill-after=5 "$secs" "$@"
    return $?
  fi
  python3 -c '
import os, signal, subprocess, sys, time
secs = float(sys.argv[1])
# Como o GNU timeout: sinal recebido pelo wrapper é encaminhado ao grupo da lane.
# Sem isto, SIGTERM/SIGINT ao grupo do roteador mataria só o wrapper e a lane
# (sessão própria) seguiria órfã até o fim, consumindo cota fora do roteador.
p = None
signaled = 0
grace_deadline = None
def _kill_group(sig):
    if p is None:
        return
    try:
        os.killpg(p.pid, sig)
    except (ProcessLookupError, PermissionError):
        pass
def _group_alive():
    if p is None:
        return False
    try:
        os.killpg(p.pid, 0)
        return True
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
def _forward(sig, frame):
    # 1º sinal: encaminha e abre a graça do --kill-after (5 s). Um 2º sinal
    # encurta a graça: quem mandou sinal duas vezes quer o grupo morto já.
    global signaled, grace_deadline
    signaled = sig
    grace_deadline = time.monotonic() + (5 if grace_deadline is None else 0)
    _kill_group(sig)
# Handlers registrados ANTES do spawn: sinal na janela do Popen não pode matar
# o wrapper deixando a lane (sessão própria) sem ninguém para encaminhá-lo.
for _sig in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
    try:
        signal.signal(_sig, _forward)
    except (OSError, ValueError):
        pass
try:
    p = subprocess.Popen(sys.argv[2:], start_new_session=True)
except OSError:
    sys.exit(127)
if signaled:
    _kill_group(signaled)
deadline = time.monotonic() + secs
while True:
    rc = p.poll()
    if rc is not None:
        if signaled:
            # Líder morto pelo sinal, mas neto que ignora o sinal sobrevive no
            # grupo: SIGKILL nos sobreviventes antes de sair, sem órfãos.
            if _group_alive():
                _kill_group(signal.SIGKILL)
            sys.exit(128 + signaled)
        sys.exit(rc if rc >= 0 else 128 - rc)
    now = time.monotonic()
    if signaled and grace_deadline is not None and now >= grace_deadline:
        # Lane ignora o sinal encaminhado: esgotada a graça, mata o grupo todo.
        _kill_group(signal.SIGKILL)
        p.wait()
        sys.exit(128 + signaled)
    if now >= deadline:
        break
    time.sleep(0.02)
# Prazo venceu sem sinal: SIGTERM ao grupo, SIGKILL após 5 s (como --kill-after).
_kill_group(signal.SIGTERM)
try:
    p.wait(timeout=5)
    if _group_alive():
        _kill_group(signal.SIGKILL)
    sys.exit(128 + signaled if signaled else 124)
except subprocess.TimeoutExpired:
    _kill_group(signal.SIGKILL)
    p.wait()
    sys.exit(137)
' "$secs" "$@"
}

run_omp() {
  # omp sem ferramentas e sem sessão salva; o prompt entra pelo stdin.
  with_lane_timeout "${ROUTE_LANE_TIMEOUT_S:-600}" omp -p --model "$1" --no-session --no-tools --no-extensions < "$prompt_file" > "$2" 2> "$2.err"
}

run_nim_direct() {
  # Sem omp (nuvem): chama a API NIM direto com NVIDIA_API_KEY do ambiente.
  # A chave nunca é impressa; erros mostram só a classe da exceção.
  # Teto total da chamada (timeout do urlopen é por operação, não cobre resposta lenta):
  # with_lane_timeout usa timeout/gtimeout ou, sem eles (macOS), o wrapper python3 —
  # o teto externo vale em qualquer ambiente, nunca um binário `timeout` inexistente.
  local total_s="${ROUTE_NIM_TIMEOUT_S:-120}"
  with_lane_timeout "$((total_s + 5))" python3 -I - "$1" "$prompt_file" "$2" "${ROUTE_NIM_MAX_TOKENS:-4096}" "$total_s" <<'PY'
import json, os, sys, urllib.error, urllib.request
model, prompt_path, out_path = sys.argv[1:4]
max_tokens, timeout_s = int(sys.argv[4]), int(sys.argv[5])
key = os.environ.get("NVIDIA_API_KEY", "")
if not key:
    sys.exit(2)
prompt = open(prompt_path, encoding="utf-8").read()
body = json.dumps({
    "model": model,
    "messages": [{"role": "user", "content": prompt}],
    "max_tokens": max_tokens,
    "temperature": 0.2,
}).encode()
# Endpoint oficial. Só os testes trocam por um servidor local (127.0.0.1); a chave nunca vai
# para outro host por causa de uma variável de ambiente.
NIM_URL = "https://integrate.api.nvidia.com/v1/chat/completions"
override = os.environ.get("ROUTE_NIM_URL", "")
if override:
    from urllib.parse import urlsplit
    parts = urlsplit(override)
    # Só http://127.0.0.1 sem usuário/senha. Compara o host real (não o texto), para não
    # aceitar truques como http://127.0.0.1:@host-externo/.
    if parts.scheme != "http" or parts.hostname != "127.0.0.1" or parts.username or parts.password:
        sys.stderr.write("nim: ROUTE_NIM_URL só aceita 127.0.0.1 (testes)\n")
        sys.exit(2)
    NIM_URL = override
req = urllib.request.Request(
    NIM_URL,
    data=body,
    headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"},
)
class _SemRedirecionamento(urllib.request.HTTPRedirectHandler):
    # Não segue redirecionamento: a chave só vai ao endereço validado, nunca a um Location.
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise urllib.error.HTTPError(req.full_url, code, "redirecionamento recusado", headers, fp)

try:
    # ProxyHandler({}): sem proxy do ambiente (HTTP_PROXY, HTTPS_PROXY), para a chave não sair por ele.
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), _SemRedirecionamento)
    with opener.open(req, timeout=timeout_s) as r:
        data = json.load(r)
except urllib.error.HTTPError as exc:  # código HTTP distingue 401 (chave) de 429 (limite)
    sys.stderr.write("nim: HTTP %d\n" % exc.code)
    sys.exit(1)
except Exception as exc:  # não imprime cabeçalhos nem a chave
    sys.stderr.write("nim: " + type(exc).__name__ + "\n")
    sys.exit(1)
content = ((data.get("choices") or [{}])[0].get("message") or {}).get("content") or ""
if not content.strip():
    sys.stderr.write("nim: resposta vazia (possível orçamento de raciocínio esgotado)\n")
    sys.exit(1)
open(out_path, "w", encoding="utf-8").write(content.strip() + "\n")
PY
}

# NIM: usa omp quando instalado (Mac); senão a API direta (nuvem).
run_nim() {
  local omp_model="$1" api_model="$2" out="$3"
  if command -v omp >/dev/null 2>&1; then
    run_omp "$omp_model" "$out"
  else
    run_nim_direct "$api_model" "$out"
  fi
}

run_codex() {
  with_lane_timeout "${ROUTE_LANE_TIMEOUT_S:-600}" codex exec -m "$1" -s read-only --ephemeral --skip-git-repo-check -o "$2" - < "$prompt_file" > "$2.raw" 2>&1
}

# Modelo que cada lane chama. Usado pelo dry-run e pelos testes.
lane_model() {
  case "$1" in
    codex-sol)     echo "openai-codex/gpt-6.2-sol" ;;
    cli-sol)       echo "gpt-6.2-sol (codex exec)" ;;
    cli-terra)     echo "gpt-6.1-terra (codex exec)" ;;
    cli-luna)      echo "gpt-6-luna (codex exec)" ;;
    codex-terra)   echo "openai-codex/gpt-6.1-terra" ;;
    codex-luna)    echo "openai-codex/gpt-6-luna" ;;
    codex-luna5)   echo "openai-codex/gpt-5.6-luna" ;;
    nim-lightning) echo "nvidia/nvidia/nemotron-3.5-lightning-30b-a3b" ;;
    nim-vl)        echo "nvidia/nvidia/nemotron-3.5-super-vl-120b-a12b" ;;
    *)             echo "desconhecido" ;;
  esac
}

run_lane() {
  local lane="$1" out="$2"
  # Dry-run: não chama modelo. ROUTE_DRY_FAIL lista lanes que devem falhar (simula erro).
  if [[ "${ROUTE_DRY_RUN:-0}" == "1" ]]; then
    case " ${ROUTE_DRY_FAIL:-} " in *" $lane "*) return 1 ;; esac
    echo "dry-run lane=$lane model=$(lane_model "$lane")" > "$out"
    return 0
  fi
  case "$lane" in
    codex-sol)     run_omp openai-codex/gpt-6.2-sol "$out" ;;
    cli-sol)       run_codex gpt-6.2-sol "$out" ;;
    cli-terra)     run_codex gpt-6.1-terra "$out" ;;
    cli-luna)      run_codex gpt-6-luna "$out" ;;
    codex-terra)   run_omp openai-codex/gpt-6.1-terra "$out" ;;
    codex-luna)    run_omp openai-codex/gpt-6-luna "$out" ;;
    codex-luna5)   run_omp openai-codex/gpt-5.6-luna "$out" ;;
    nim-lightning) run_nim nvidia/nvidia/nemotron-3.5-lightning-30b-a3b nvidia/nemotron-3.5-lightning-30b-a3b "$out" ;;
    nim-vl)        run_nim nvidia/nvidia/nemotron-3.5-super-vl-120b-a12b nvidia/nemotron-3.5-super-vl-120b-a12b "$out" ;;
    *) echo "lane desconhecida: $lane" >&2; return 2 ;;
  esac
}

# Lista o mapa lane->modelo e sai (usado pelos testes; não chama nenhum modelo).
if [[ "${ROUTE_LIST_MODELS:-0}" == "1" ]]; then
  for l in codex-sol cli-sol cli-terra cli-luna codex-terra codex-luna codex-luna5 nim-lightning nim-vl; do
    echo "$l $(lane_model "$l")"
  done
  exit 0
fi

# Reserva sob lock portável (fcntl, sem flock(1) — ausente no macOS): seleção, tentativa e
# registro (cooldown/uso) formam uma unidade entre execuções concorrentes no mesmo estado.
# Um processo Python mantém o flock neste arquivo durante todo o laço; o padrão fcntl do
# record_failure usa outro arquivo (.lock do cooldown), sem deadlock. O titular observa o
# pai: se o roteador morrer, o flock é liberado ao sair; no fim, o trap mata e espera o titular.
# O trap de liberação é instalado antes da aquisição: falha ou sinal durante a espera
# pela vez também libera (titular encerrado, sinal de pronto removido), não só as saídas
# normais 0/75/1 do laço.
route_lock_file="$state/route.lock"
route_lock_ready="$state/.route.lock-ready.$$"
route_lock_pid=""
release_route_lock() {
  if [[ -n "$route_lock_pid" ]]; then
    kill "$route_lock_pid" 2>/dev/null || true
    wait "$route_lock_pid" 2>/dev/null || true
    route_lock_pid=""
  fi
  rm -f "$route_lock_ready"
}
acquire_route_lock() {
  rm -f "$route_lock_ready"
  python3 - "$route_lock_file" "$route_lock_ready" "$$" >/dev/null <<'PY' &
import fcntl, os, sys, time
lock = open(sys.argv[1], "a+")
try:
    fcntl.flock(lock, fcntl.LOCK_EX)
    with open(sys.argv[2], "w"):
        pass
    parent = int(sys.argv[3])
    while os.getppid() == parent:
        try:
            os.kill(parent, 0)
        except ProcessLookupError:
            break
        except PermissionError:
            pass
        time.sleep(0.2)
finally:
    # Pai morto antes do trap de liberação: o titular remove o sinal de pronto ao sair.
    try:
        os.unlink(sys.argv[2])
    except OSError:
        pass
PY
  route_lock_pid=$!
  while [[ ! -e "$route_lock_ready" ]]; do
    kill -0 "$route_lock_pid" 2>/dev/null || { echo "roteador: titular do lock morreu antes de reservar o estado" >&2; route_lock_pid=""; rm -f "$route_lock_ready"; return 1; }
    python3 -c 'import time; time.sleep(0.05)'
  done
  rm -f "$route_lock_ready"
}
trap 'release_route_lock; rm -rf "$tmp"' EXIT
acquire_route_lock

attempted=""
chosen=""
attempts=0
first_plan=""
while :; do
  # Lanes ainda não tentadas, na ordem da cadeia.
  remaining=""
  for lane in $chain; do
    case " $attempted " in
      *" $lane "*) ;;
      *) remaining="$remaining $lane" ;;
    esac
  done
  plan="$(select_lanes "$remaining")"
  if [[ -z "$first_plan" ]]; then first_plan="$plan"; fi
  if [[ "${ROUTE_PLAN_ONLY:-0}" == "1" ]]; then
    # Só para testes: mostra a ordem escolhida e sai, sem chamar nenhum modelo.
    if [[ -z "$plan" ]]; then exit 75; fi
    echo "$plan"
    exit 0
  fi
  if [[ -z "$plan" ]]; then
    break
  fi
  lane="${plan%% *}"
  attempts=$((attempts + 1))
  attempted="$attempted $lane"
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
  echo "lane $lane falhou (exit $code); recalculando a elegibilidade." >&2
done

# Metadados da decisão: sem prompt, sem resposta.
printf '{"run_id":"%s","role":"%s","first_plan":"%s","chosen":"%s","attempts":%s}\n' \
  "$run_id" "$role" "$first_plan" "$chosen" "$attempts" > "$state/$run_id.meta.json"
chmod 600 "$state/$run_id.meta.json"

if [[ -z "$chosen" ]]; then
  if [[ $attempts -eq 0 ]]; then
    echo "nenhum provedor do papel '$role' está abaixo da margem de ${safety} agora. Aguarde o reset ou use um subagente Claude." >&2
    exit 75
  fi
  echo "todas as lanes elegíveis do papel '$role' falharam. Veja $state/usage.jsonl." >&2
  exit 1
fi
