#!/usr/bin/env bash
# Testes do roteador scripts/ai/route.sh. Nenhum modelo é chamado: usa ROUTE_DRY_RUN=1
# (execução simulada, com ROUTE_DRY_FAIL para simular falhas) e ROUTE_PLAN_ONLY=1 (só a ordem).
# O `omp` é falso e devolve o JSON de uso definido pelo teste. Falha de execução conta como falha.
set -uo pipefail
# Ambiente isolado: nada herdado do shell de quem roda.
for v in $(env | grep -o '^ROUTE_[A-Z_]*' ); do unset "$v"; done
unset NVIDIA_API_KEY FAKE_LOG FAKE_PROMPT FAKE_OMP_FAIL FAKE_OMP_EMPTY FAKE_OMP_SLEEP FAKE_CODEX_FAIL FAKE_CODEX_USED FAKE_USAGE_JSON FAKE_USAGE_SEQ_FILE

# Estado isolado: nada escrito no HOME real de quem roda.
export HOME="$(mktemp -d "${TMPDIR:-/tmp}/route-home.XXXXXX")"
here="$(cd "$(dirname "$0")" && pwd)"
route="$here/route.sh"
work="$(mktemp -d "${TMPDIR:-/tmp}/route-test.XXXXXX")"
fails=0
n=0
printf 'teste' > "$work/teste.txt"

# omp falso: `usage --json` devolve FAKE_USAGE_JSON (ou um padrão com consumo de FAKE_CODEX_USED).
mkdir -p "$work/mac-bin"
cat > "$work/mac-bin/omp" <<'OMP'
#!/usr/bin/env bash
if [[ "${1:-}" == "usage" && "${2:-}" == "--json" ]]; then
  # Sequenciável por estado em arquivo: cada leitura devolve a linha N do arquivo
  # (JSON por linha) e avança o contador em <arquivo>.count; além do fim, repete a última.
  if [[ -n "${FAKE_USAGE_SEQ_FILE:-}" ]]; then
    seq_idx=0
    if [[ -f "$FAKE_USAGE_SEQ_FILE.count" ]]; then IFS= read -r seq_idx < "$FAKE_USAGE_SEQ_FILE.count" || seq_idx=0; fi
    [[ "$seq_idx" =~ ^[0-9]+$ ]] || seq_idx=0
    seq_line=""; seq_last=""; seq_i=0; seq_l=""
    while IFS= read -r seq_l || [[ -n "$seq_l" ]]; do
      [[ -n "$seq_l" ]] || continue
      seq_last="$seq_l"
      if [[ "$seq_i" == "$seq_idx" ]]; then seq_line="$seq_l"; fi
      seq_i=$((seq_i + 1))
    done < "$FAKE_USAGE_SEQ_FILE"
    printf '%s\n' "$((seq_idx + 1))" > "$FAKE_USAGE_SEQ_FILE.count"
    printf '%s' "${seq_line:-$seq_last}"
    exit 0
  fi
  if [[ -n "${FAKE_USAGE_JSON:-}" ]]; then printf '%s' "$FAKE_USAGE_JSON"; exit 0; fi
  cat <<JSON
{"reports":[
 {"provider":"openai-codex","metadata":{"allowed":true,"limitReached":false},"limits":[{"amount":{"usedFraction":${FAKE_CODEX_USED:-0.10}}}]},
 {"provider":"anthropic","metadata":{"allowed":true,"limitReached":false},"limits":[{"amount":{"usedFraction":0.10}}]}
]}
JSON
  exit 0
fi
if [[ "${1:-}" == "-p" ]]; then
  model=""; prev=""
  for a in "$@"; do [[ "$prev" == "--model" ]] && model="$a"; prev="$a"; done
  echo "omp $*" >> "$FAKE_LOG"
  if [[ -n "${FAKE_OMP_IGNORE_GC:-}" ]]; then
    # Neto que ignora os sinais terminais: so escreve o marcador se sobreviver ao
    # forward do wrapper. O .gc-ready so sai depois de instalar o SIG_IGN.
    python3 -c 'import signal,sys,time; [signal.signal(s, signal.SIG_IGN) for s in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP)]; open(sys.argv[1]+".gc-ready","w").close(); time.sleep(2); open(sys.argv[1]+".gc-wrote","w").close()' "$FAKE_PROMPT" &
  fi
  if [[ -n "${FAKE_OMP_IGNORE_TERM:-}" ]]; then trap '' TERM INT HUP; fi
  if [[ -n "${FAKE_OMP_SLEEP:-}" ]]; then python3 -c 'import time,sys; time.sleep(float(sys.argv[1]))' "$FAKE_OMP_SLEEP"; fi
  if [[ -n "${FAKE_OMP_FAIL:-}" && " $FAKE_OMP_FAIL " == *" $model "* ]]; then echo "falha simulada" >&2; exit 1; fi
  cat > "$FAKE_PROMPT"
  if [[ -n "${FAKE_OMP_EMPTY:-}" && " $FAKE_OMP_EMPTY " == *" $model "* ]]; then exit 0; fi
  echo "resposta-omp-$model"
  exit 0
fi
echo "omp falso: chamada inesperada: $*" >&2
exit 99
OMP
chmod +x "$work/mac-bin/omp"

# codex falso: `codex exec -m MODELO ... -o ARQUIVO -` escreve a resposta em ARQUIVO e registra.
cat > "$work/mac-bin/codex" <<'CODEX'
#!/usr/bin/env bash
model=""; out=""; prev=""
for a in "$@"; do
  case "$prev" in -m) model="$a" ;; -o) out="$a" ;; esac
  prev="$a"
done
echo "codex $*" >> "$FAKE_LOG"
if [[ -n "${FAKE_CODEX_FAIL:-}" && " $FAKE_CODEX_FAIL " == *" $model "* ]]; then echo "falha simulada" >&2; exit 1; fi
cat > "$FAKE_PROMPT"
printf 'resposta-codex-%s\n' "$model" > "$out"
exit 0
CODEX
chmod +x "$work/mac-bin/codex"
export FAKE_LOG="$work/calls.log"
export FAKE_PROMPT="$work/prompt-seen.txt"
: > "$FAKE_LOG"

# Nuvem: PATH sem omp, só python3 e utilitários básicos.
mkdir -p "$work/cloud-bin"
ln -sf "$(type -P python3)" "$work/cloud-bin/python3"
# type -P (não command -v): ignora funções/aliases do shell de quem roda, que
# resolveriam para nomes nus ("awk") e gerariam symlinks em loop (awk -> awk).
for tool in bash date cat mktemp chmod mkdir rm dirname sed awk grep tr cut env sleep seq; do
  t="$(type -P "$tool" 2>/dev/null || true)"
  [[ -n "$t" ]] && ln -sf "$t" "$work/cloud-bin/$tool"
done
# Shim de timeout que ENFORÇA a duração (substitui o shim antigo, que a ignorava):
# parseia --kill-after e o prazo, roda o comando em segundo plano e o mata ao vencer.
# É o stand-in do GNU timeout para o ambiente sem ele — mas o teste do #642 roda
# deliberadamente SEM este shim (bin "sem-timeout" abaixo), provando o wrapper python3.
cat > "$work/cloud-bin/timeout" <<'TO'
#!/usr/bin/env bash
kill_after=5
while [[ "${1:-}" == --kill-after=* ]]; do kill_after="${1#--kill-after=}"; shift; done
secs="${1:?}"; shift
# <&0 explícito: sem ele, o shell desvia o stdin de comando em segundo plano para
# /dev/null, quebrando o heredoc do NIM e o prompt redirecionado das lanes.
"$@" <&0 &
cmd_pid=$!
( sleep "$secs"; kill "$cmd_pid" 2>/dev/null; sleep "$kill_after"; kill -9 "$cmd_pid" 2>/dev/null ) &
watch_pid=$!
wait "$cmd_pid" 2>/dev/null; rc=$?
kill "$watch_pid" 2>/dev/null; wait "$watch_pid" 2>/dev/null
# wait devolve 143/137 quando o prazo venceu; normaliza para tal apenas se ainda vivo ao fim
if [[ $rc -eq 0 ]]; then exit 0; fi
exit "$rc"
TO
chmod +x "$work/cloud-bin/timeout"
# Binário "macOS sem GNU coreutils": os mesmos utilitários, mas SEM timeout nem gtimeout.
# Prova que with_lane_timeout impõe o teto pelo wrapper python3 (#642), sem o binário.
mkdir -p "$work/no-gtimeout-bin"
for tool in bash date cat mktemp chmod mkdir rm dirname sed awk grep tr cut env seq sleep; do
  t="$(type -P "$tool" 2>/dev/null || true)"
  [[ -n "$t" ]] && ln -sf "$t" "$work/no-gtimeout-bin/$tool"
done
ln -sf "$(type -P python3)" "$work/no-gtimeout-bin/python3"

# Servidor NIM local (127.0.0.1) que registra cada requisição e responde sem rede externa.
cat > "$work/nim_server.py" <<'PY'
import http.server, json, sys
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        n = int(self.headers.get("Content-Length", 0))
        body = json.loads(self.rfile.read(n))
        # Loga o valor exato do Authorization: o harness injeta a chave falsa test-only,
        # então dá para assertar o Bearer sem vazar segredo real.
        with open(sys.argv[2], "a") as f:
            f.write(json.dumps({"path": self.path, "model": body.get("model"),
                                "auth": self.headers.get("Authorization"),
                                "prompt": body["messages"][0]["content"]}) + "\n")
        # Recusa chave diferente da esperada: só o Bearer exato passa daqui.
        if self.headers.get("Authorization") != "Bearer test-only":
            err = json.dumps({"error": "invalid api key (simulado)"}).encode()
            self.send_response(401)
            self.send_header("Content-Length", str(len(err)))
            self.end_headers()
            self.wfile.write(err)
            return
        # DORMIR antes do 429: alarga de propósito a janela seleção→registro da lane
        # lightning no teste de concorrência (#652) — sem lock, as duas execuções
        # selecionam antes de qualquer registro; com lock, a 2ª espera e sai 75.
        if "DORMIR" in json.dumps(body):
            import time
            time.sleep(4)
        if "lightning" in str(body.get("model")):
            # Demora deliberada antes do 429: janela real de sobreposição para o
            # teste concorrente do #652 (sem lock, a 2ª execução seleciona e chama
            # durante esta espera, antes de a 1ª registrar a tentativa).
            import time
            time.sleep(1.5)
            err = json.dumps({"error": "rate limit (simulado)"}).encode()
            self.send_response(429)
            self.send_header("Content-Length", str(len(err)))
            self.end_headers()
            self.wfile.write(err)
            return
        if self.path.startswith("/redireciona"):
            self.send_response(302)
            self.send_header("Location", "http://attacker.example/captura")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        resp = json.dumps({"choices": [{"message": {"content": "resposta-nim"}}]}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(resp)))
        self.end_headers()
        self.wfile.write(resp)
    def log_message(self, *a):
        pass
# Threading: requisições lentas (DORMIR/lightning) não serializam as demais.
server = http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), H)
with open(sys.argv[3], "w") as f:
    f.write(str(server.server_address[1]))
server.serve_forever()
PY
nim_log="$work/nim-req.log"
nim_port_file="$work/nim-port.txt"
nim_port=""
# Porta 0: o sistema atribui uma livre (sem sorteio/colisão em paralelo) e o
# servidor grava a porta real em nim_port_file, lida abaixo.
python3 "$work/nim_server.py" 0 "$nim_log" "$nim_port_file" >/dev/null 2>&1 &
nim_pid=$!
cleanup() {  # preserva o código de saída do teste
  local rc=$?
  kill -9 "$nim_pid" 2>/dev/null
  # titulares de lock do roteador se encerram sozinhos ao perder o pai (ver route.sh)
  rm -rf "$work"
  exit "$rc"
}
trap cleanup EXIT
nim_ready=0
for _ in $(seq 1 50); do
  if [[ -s "$nim_port_file" ]]; then
    nim_port="$(cat "$nim_port_file")"
    if python3 -c "import socket,sys; socket.create_connection(('127.0.0.1', int(sys.argv[1])), 0.2)" "$nim_port" 2>/dev/null; then nim_ready=1; break; fi
  fi
  sleep 0.1
done
if [[ "$nim_ready" -ne 1 ]]; then echo "FAIL servidor NIM local não subiu"; exit 1; fi

ok()   { n=$((n + 1)); echo "ok   $1"; }
bad()  { fails=$((fails + 1)); echo "FAIL $1"; }
check() {  # check <nome> <esperado> <obtido>
  if [[ "$2" == "$3" ]]; then ok "$1"; else bad "$1: esperado '$2', obtido '$3'"; fi
}
first() { echo "${1%% *}"; }
has_lane() { case " $1 " in *" $2 "*) echo 1 ;; *) echo 0 ;; esac; }

# Executa o roteador com estado próprio. Stdout em $work/out, código em $work/code.
# Uso: route_run <estado> <ambiente...> -- <papel>
route_run() {
  local state="$1"; shift
  local -a envs=()
  while [[ $# -gt 0 && "$1" != "--" ]]; do envs+=("$1"); shift; done
  shift
  local role="$1"
  set +e
  # Dry-run é o padrão: nenhum teste pode chamar modelo real. Só ROUTE_PLAN_ONLY sai antes.
  env ROUTE_DRY_RUN=1 "${envs[@]}" ROUTE_STATE_DIR="$state" "$route" "$role" - < "$work/teste.txt" > "$work/out" 2> "$work/err"
  echo $? > "$work/code"
  set -e
}
code_of() { cat "$work/code"; }

# Plano (ROUTE_PLAN_ONLY): a ordem escolhida. Erro de execução vira ERRO_EXECUCAO.
# plan() devolve ERRO_EXECUCAO também quando o plano sai vazio sem a saída 75 esperada.
plan() {  # plan <estado> <ambiente...> -- <papel>
  local state="$1"; shift
  local -a envs=()
  while [[ $# -gt 0 && "$1" != "--" ]]; do envs+=("$1"); shift; done
  shift
  route_run "$state" "${envs[@]}" ROUTE_PLAN_ONLY=1 -- "$1"
  if [[ "$(code_of)" -ne 0 && "$(code_of)" -ne 75 ]]; then echo "ERRO_EXECUCAO($(code_of))"; else cat "$work/out"; fi
}
mac() { echo "PATH=$work/mac-bin:$work/cloud-bin"; }
S() { mktemp -d "$work/state.XXXX"; }

# ---------- 0. Dois servidores NIM locais de uma vez (#645) ----------
# Porta 0 nos dois: o sistema atribui portas livres distintas e os dois respondem
# ao mesmo tempo — é o cenário de duas suítes do roteador em paralelo.
nim_log2="$work/nim-req2.log"; nim_port_file2="$work/nim-port2.txt"
python3 "$work/nim_server.py" 0 "$nim_log2" "$nim_port_file2" >/dev/null 2>&1 &
nim_pid2=$!
nim2_port=""
for _ in $(seq 1 50); do
  [[ -s "$nim_port_file2" ]] && nim2_port="$(cat "$nim_port_file2")" && break
  sleep 0.1
done
check "645 segundo servidor NIM tambem sobe com porta real" "1" "$([[ -n "$nim2_port" ]] && echo 1 || echo 0)"
check "645 portas dos dois servidores sao distintas (sem colisao)" "1" \
  "$([[ -n "$nim2_port" && "$nim2_port" != "$nim_port" ]] && echo 1 || echo 0)"
check "645 segundo servidor responde 200 com Bearer exato" "resposta-nim" \
  "$(python3 - "$nim2_port" <<'PY'
import json, sys, urllib.request
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
req = urllib.request.Request(
    "http://127.0.0.1:%s/v1/chat/completions" % sys.argv[1],
    data=json.dumps({"model": "nvidia/nemotron-3.5-super-vl-120b-a12b",
                     "messages": [{"role": "user", "content": "teste"}]}).encode(),
    headers={"Authorization": "Bearer test-only", "Content-Type": "application/json"})
print(json.load(opener.open(req, timeout=5))["choices"][0]["message"]["content"])
PY
)"
kill "$nim_pid2" 2>/dev/null; wait "$nim_pid2" 2>/dev/null; true
exhaust_nim() {  # exhaust_nim <estado>: 60 tentativas NIM na última hora
  python3 - "$1/usage.jsonl" <<'PY'
import datetime, json, sys
now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
with open(sys.argv[1], "w") as f:
    for _ in range(60):
        f.write(json.dumps({"ts": now, "run_id": "t", "role": "worker", "lane": "nim-lightning", "ok": True}) + "\n")
PY
}

# ---------- 1. Primazia e plano completo (Mac) ----------
check "mac worker plano completo: primaria, depois NIM e demais" \
  "codex-luna nim-lightning cli-luna codex-luna5" \
  "$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_CODEX_USED=0.50 -- worker)"
check "mac critical primaria gpt-6.2-sol na frente" "codex-sol" \
  "$(first "$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_CODEX_USED=0.50 -- critical)")"
check "mac leader primaria gpt-6.1-terra na frente" "codex-terra" \
  "$(first "$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_CODEX_USED=0.50 -- leader)")"

# ---------- 2. Mapa lane -> modelo completo (todas as lanes) ----------
expected_map="codex-sol openai-codex/gpt-6.2-sol
cli-sol gpt-6.2-sol (codex exec)
cli-terra gpt-6.1-terra (codex exec)
cli-luna gpt-6-luna (codex exec)
codex-terra openai-codex/gpt-6.1-terra
codex-luna openai-codex/gpt-6-luna
codex-luna5 openai-codex/gpt-5.6-luna
nim-lightning nvidia/nvidia/nemotron-3.5-lightning-30b-a3b
nim-vl nvidia/nvidia/nemotron-3.5-super-vl-120b-a12b"
got_map="$(env ROUTE_LIST_MODELS=1 "$route" worker - < "$work/teste.txt")"
check "mapa completo lane->modelo bate com a tabela" "$expected_map" "$got_map"
check "plano completo critical (Mac)" "codex-sol nim-lightning cli-sol codex-terra" \
  "$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_CODEX_USED=0.50 -- critical)"
check "plano completo leader (Mac)" "codex-terra nim-vl cli-terra codex-sol" \
  "$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_CODEX_USED=0.50 -- leader)"
check "plano completo review (Mac)" "codex-luna5 nim-vl cli-luna" \
  "$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_CODEX_USED=0.50 -- review)"
check "primazia leader primario plano" "codex-terra" "$(first "$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_CODEX_USED=0.50 -- leader)")"
check "primazia review primario plano" "codex-luna5" "$(first "$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_CODEX_USED=0.50 -- review)")"
route_run "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" -- worker
check "mac worker executa gpt-6-luna (codex-luna)" \
  "dry-run lane=codex-luna model=openai-codex/gpt-6-luna" "$(cat "$work/out")"
route_run "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" -- critical
check "mac critical executa gpt-6.2-sol (codex-sol)" \
  "dry-run lane=codex-sol model=openai-codex/gpt-6.2-sol" "$(cat "$work/out")"
route_run "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" -- leader
check "mac leader executa gpt-6.1-terra (codex-terra)" \
  "dry-run lane=codex-terra model=openai-codex/gpt-6.1-terra" "$(cat "$work/out")"
fb="$(S)"; exhaust_nim "$fb"
route_run "$fb" "PATH=$work/mac-bin:$work/cloud-bin" ROUTE_DRY_FAIL="codex-luna" -- worker
check "mac fallback worker vai para cli-luna (gpt-6-luna via codex exec)" \
  "dry-run lane=cli-luna model=gpt-6-luna (codex exec)" "$(cat "$work/out")"
nx="$(S)"; exhaust_nim "$nx"
route_run "$nx" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_CODEX_USED=0.50 ROUTE_DRY_FAIL="codex-luna cli-luna" -- worker
check "mac fallback worker com NIM esgotado vai para codex-luna5 (gpt-5.6-luna)" \
  "dry-run lane=codex-luna5 model=openai-codex/gpt-5.6-luna" "$(cat "$work/out")"

# Plano e dry-run não chamam binário nenhum.
: > "$FAKE_LOG"
plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" -- worker >/dev/null
route_run "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" -- worker
check "plano e dry-run nao chamam omp nem codex" "0" "$(wc -l < "$FAKE_LOG" | tr -d ' ')"

# ---------- 2b. Execução real contra binários falsos (sem quota) ----------
route_run "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" ROUTE_DRY_RUN=0 -- worker
check "execucao real worker: saida 0 no sucesso" "0" "$(code_of)"
check "execucao real worker: resposta da lane primaria (omp, gpt-6-luna)" \
  "resposta-omp-openai-codex/gpt-6-luna" "$(cat "$work/out")"
check "execucao real worker: comando omp com o modelo certo" "1" \
  "$(grep -c -- 'omp -p --model openai-codex/gpt-6-luna' "$FAKE_LOG")"
: > "$FAKE_LOG"
fb="$(S)"; exhaust_nim "$fb"
route_run "$fb" "PATH=$work/mac-bin:$work/cloud-bin" ROUTE_DRY_RUN=0 FAKE_OMP_FAIL="openai-codex/gpt-6-luna" -- worker
check "execucao real fallback: primaria falha e cli-luna responde (codex exec)" \
  "resposta-codex-gpt-6-luna" "$(cat "$work/out")"
check "execucao real fallback: comando codex com gpt-6-luna" "1" \
  "$(grep -c -- 'codex exec -m gpt-6-luna' "$FAKE_LOG")"
check "execucao real fallback: falha da primaria registrada" "1" \
  "$(grep -c '"lane":"codex-luna","ok":false' "$fb/usage.jsonl")"
: > "$FAKE_LOG"
: > "$nim_log"
nst="$(S)"
route_run "$nst" "PATH=$work/cloud-bin" NVIDIA_API_KEY=test-only ROUTE_DRY_RUN=0 \
  ROUTE_NIM_URL="http://127.0.0.1:$nim_port/v1/chat/completions" -- review
check "execucao real nuvem: NIM-VL responde sem omp nem codex" "resposta-nim" "$(cat "$work/out")"
check "execucao real nuvem: modelo NIM-VL real na requisicao" "1" \
  "$(grep -c 'nvidia/nemotron-3.5-super-vl-120b-a12b' "$nim_log" || true)"
check "execucao real nuvem: requisicao autenticada com o Bearer exato esperado" "1" "$(grep -c '"auth": "Bearer test-only"' "$nim_log")"
check "execucao real nuvem: prompt exato na requisicao NIM" "teste" \
  "$(python3 -c "import json,sys; print(json.loads(open(sys.argv[1]).readline())['prompt'])" "$nim_log")"
check "ledger de uso sem prompt nem chave" "0" \
  "$(grep -c 'teste\|test-only' "$nst/usage.jsonl" | awk '{print $1+0}')"
check "execucao real nuvem: chave nao aparece na saida nem nos erros" "0" \
  "$(grep -c 'test-only' "$work/out" "$work/err" | awk -F: '{s+=$2} END{print s+0}')"

: > "$nim_log"
nst2="$(S)"
route_run "$nst2" "PATH=$work/cloud-bin" NVIDIA_API_KEY=test-only ROUTE_DRY_RUN=0 \
  ROUTE_NIM_URL="http://127.0.0.1:$nim_port/v1/chat/completions" -- worker
check "falha real do NIM (429): saida 1, sem resposta" "1" "$(code_of)"
check "falha real do NIM (429): stdout vazio" "" "$(cat "$work/out")"
check "falha real do NIM: registrada no uso (conta no orcamento)" "1" \
  "$(grep -c '"lane":"nim-lightning","ok":false' "$nst2/usage.jsonl")"
check "falha real do NIM: cooldown gravado" "1" \
  "$(python3 -c "import json,sys; print(1 if 'nim-lightning' in json.load(open(sys.argv[1])) else 0)" "$nst2/cooldown.json")"
# Chave errada é recusada pelo servidor (401), não só registrada diferente no log.
: > "$nim_log"
wk_st="$(S)"
route_run "$wk_st" "PATH=$work/cloud-bin" NVIDIA_API_KEY=chave-errada ROUTE_DRY_RUN=0 \
  ROUTE_NIM_URL="http://127.0.0.1:$nim_port/v1/chat/completions" -- review
check "644 chave errada: servidor recusa (401), saida 1" "1" "$(code_of)"
check "644 chave errada: HTTP 401 no erro da lane" "1" "$(grep -c 'nim: HTTP 401' "$work/err" || true)"
check "644 chave errada: valor exato registrado no log do servidor" "1" \
  "$(grep -c '"auth": "Bearer chave-errada"' "$nim_log" || true)"
check "644 chave errada: o Bearer esperado nao aparece para a chave errada" "0" \
  "$(grep -c '"auth": "Bearer test-only"' "$nim_log" || true)"
route_run "$(S)" "PATH=$work/cloud-bin" NVIDIA_API_KEY=test-only ROUTE_DRY_RUN=0 \
  ROUTE_NIM_URL="https://exemplo.invalido/v1" -- worker
set +e
env PATH="$work/cloud-bin" NVIDIA_API_KEY=test-only ROUTE_DRY_RUN=0 \
  ROUTE_NIM_URL="http://127.0.0.1:@attacker.example/v1" ROUTE_STATE_DIR="$(S)" \
  "$route" worker "$work/teste.txt" > "$work/out" 2> "$work/err"
bcode=$?
set -e
check "ROUTE_NIM_URL com usuario falso (127.0.0.1:@host) e recusado" "1" "$bcode"
check "ROUTE_NIM_URL com usuario falso: nada enviado ao host externo" "1" \
  "$(grep -c 'só aceita 127.0.0.1' "$work/err" || true)"
check "ROUTE_NIM_URL fora de 127.0.0.1 e recusado (chave nao vai para outro host)" "1" \
  "$(grep -c 'só aceita 127.0.0.1' "$work/err" || true)"

# Saída vazia com código zero conta como falha e a próxima lane responde.
: > "$FAKE_LOG"
ve="$(S)"; exhaust_nim "$ve"
route_run "$ve" "PATH=$work/mac-bin:$work/cloud-bin" ROUTE_DRY_RUN=0 FAKE_OMP_EMPTY="openai-codex/gpt-6-luna" -- worker
check "saida vazia com codigo 0 conta como falha e cai para cli-luna" "resposta-codex-gpt-6-luna" "$(cat "$work/out")"
# ---------- 2c. Execução real de cada lane primária e de cada papel ----------
: > "$FAKE_LOG"
route_run "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" ROUTE_DRY_RUN=0 -- critical
check "execucao real critical: gpt-6.2-sol (codex-sol via omp)" \
  "resposta-omp-openai-codex/gpt-6.2-sol" "$(cat "$work/out")"
route_run "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" ROUTE_DRY_RUN=0 -- leader
check "execucao real leader: gpt-6.1-terra (codex-terra via omp)" \
  "resposta-omp-openai-codex/gpt-6.1-terra" "$(cat "$work/out")"
route_run "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" ROUTE_DRY_RUN=0 -- review
check "execucao real review: gpt-5.6-luna (codex-luna5 via omp)" \
  "resposta-omp-openai-codex/gpt-5.6-luna" "$(cat "$work/out")"
fb2="$(S)"; exhaust_nim "$fb2"
route_run "$fb2" "PATH=$work/mac-bin:$work/cloud-bin" ROUTE_DRY_RUN=0 FAKE_OMP_FAIL="openai-codex/gpt-6.2-sol" -- critical
check "execucao real critical com falha da primaria: cli-sol (gpt-6.2-sol via codex exec)" \
  "resposta-codex-gpt-6.2-sol" "$(cat "$work/out")"

# Prompt de arquivo com várias linhas chega ao binário idêntico (sem newline final).
printf 'linha um\nlinha dois com acento: ção\n\n' > "$work/prompt-multi.txt"
rm -f "$FAKE_PROMPT"
route_run "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" ROUTE_DRY_RUN=0 -- worker
set +e; route_stdin_file() { env PATH="$work/mac-bin:$work/cloud-bin" ROUTE_DRY_RUN=0 ROUTE_STATE_DIR="$(S)" "$route" worker "$work/prompt-multi.txt" > /dev/null 2>&1; }; route_stdin_file; set -e
check "prompt multi-linha de arquivo chega identico ao omp" "1" \
  "$(if cmp -s "$work/prompt-multi.txt" "$FAKE_PROMPT"; then echo 1; else echo 0; fi)"

# Encaminhamento do prompt e flags de segurança: o que chega ao binário é o que foi pedido.
: > "$FAKE_LOG"; rm -f "$FAKE_PROMPT"
route_run "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" ROUTE_DRY_RUN=0 -- worker
check "prompt encaminhado byte a byte ao omp" "teste" "$(cat "$FAKE_PROMPT" 2>/dev/null)"
check "omp com --no-session --no-tools --no-extensions" "1" \
  "$(grep -c -- '--no-session --no-tools --no-extensions' "$FAKE_LOG")"
rm -f "$FAKE_PROMPT"; : > "$FAKE_LOG"
cdx="$(S)"; exhaust_nim "$cdx"
route_run "$cdx" "PATH=$work/mac-bin:$work/cloud-bin" ROUTE_DRY_RUN=0 FAKE_OMP_FAIL="openai-codex/gpt-6-luna" -- worker
check "codex exec com sandbox read-only e --ephemeral" "1" \
  "$(grep -c -- 'codex exec -m gpt-6-luna -s read-only --ephemeral' "$FAKE_LOG")"

# Conta bloqueada junto com conta utilizável: a utilizável conta (o bloqueio vale só se todas bloqueiam).
p="$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_USAGE_JSON="$(echo '{"reports":[{"provider":"openai-codex","metadata":{"allowed":false,"limitReached":false},"limits":[{"amount":{"usedFraction":0.95}}]},{"provider":"openai-codex","metadata":{"allowed":true,"limitReached":false},"limits":[{"amount":{"usedFraction":0.10}}]}]}')" -- worker)"
check "conta bloqueada + conta utilizavel: Codex continua elegivel" "1" "$(has_lane "$p" codex-luna)"

# Timeout real do NIM: o servidor demora 4 s, o limite é 1 s, a lane falha.
: > "$nim_log"
tst="$(S)"; printf 'DORMIR' > "$work/prompt-lento.txt"
set +e
env PATH="$work/cloud-bin" NVIDIA_API_KEY=test-only ROUTE_DRY_RUN=0 ROUTE_NIM_TIMEOUT_S=1 \
  ROUTE_NIM_URL="http://127.0.0.1:$nim_port/v1/chat/completions" ROUTE_STATE_DIR="$tst" \
  "$route" review "$work/prompt-lento.txt" > "$work/out" 2> "$work/err"
tcode=$?
set -e
check "timeout real do NIM: saida 1" "1" "$tcode"
check "timeout real do NIM: falha registrada" "1" "$(grep -c '"ok":false' "$tst/usage.jsonl" 2>/dev/null || echo 0)"

# Proxy do ambiente não recebe a chave: HTTP_PROXY apontando para porta fechada não pode quebrar a chamada local.
: > "$nim_log"
pxr="$(S)"
set +e
env PATH="$work/cloud-bin" NVIDIA_API_KEY=test-only ROUTE_DRY_RUN=0 \
  HTTP_PROXY="http://127.0.0.1:9" HTTPS_PROXY="http://127.0.0.1:9" http_proxy="http://127.0.0.1:9" \
  ROUTE_NIM_URL="http://127.0.0.1:$nim_port/v1/chat/completions" ROUTE_STATE_DIR="$pxr" \
  "$route" review "$work/teste.txt" > "$work/out" 2> "$work/err"
pcode=$?
set -e
check "proxy do ambiente ignorado: NIM local responde" "resposta-nim" "$(cat "$work/out")"
check "proxy do ambiente ignorado: saida 0" "0" "$pcode"

# Redirecionamento 302 para host externo: a chave não é reenviada; a lane falha.
: > "$nim_log"
set +e
env PATH="$work/cloud-bin" NVIDIA_API_KEY=test-only ROUTE_DRY_RUN=0 \
  ROUTE_NIM_URL="http://127.0.0.1:$nim_port/redireciona/v1" ROUTE_STATE_DIR="$(S)" \
  "$route" review "$work/teste.txt" > "$work/out" 2> "$work/err"
rcode=$?
set -e
check "302 para host externo: saida 1 (lane falha)" "1" "$rcode"
check "302 para host externo: recusado, sem seguir o Location" "1" \
  "$(grep -c 'HTTP 302' "$work/err" || true)"
check "302 para host externo: so o endereco validado recebeu a requisicao" "1" \
  "$(grep -c '/redireciona/v1' "$nim_log" || true)"

# ---------- 2d. Teto externo portátil sem timeout/gtimeout (#642) ----------
# env -i: sem funções exportadas do shell de quem roda (um `timeout` definido como
# função mascararia o caminho do wrapper python3 que este teste precisa exercitar).
check "sem timeout/gtimeout no PATH: nenhum dos dois resolve" "0" \
  "$(env -i PATH="$work/mac-bin:$work/no-gtimeout-bin" bash -c 'type -P timeout || type -P gtimeout' >/dev/null 2>&1 && echo 1 || echo 0)"
# Lane omp dorme 10 s com teto de 1 s: o wrapper python3 corta ~1 s, registra a falha
# e a próxima lane (codex exec, sem dormir) responde — sem o wrapper, demoraria os 10 s.
# Dormir 10 s (e nao 4 s) com corte em 1 s deixa margem para a sobrecarga de subida
# da rota em runner lento/emulado, onde teto de 1 s + overhead passava de 4 s.
ft="$(S)"; exhaust_nim "$ft"
t0=$(date +%s)
set +e
env -i PATH="$work/mac-bin:$work/no-gtimeout-bin" HOME="$HOME" TMPDIR="${TMPDIR:-/tmp}" \
  FAKE_LOG="$FAKE_LOG" FAKE_PROMPT="$FAKE_PROMPT" FAKE_OMP_SLEEP=10 \
  ROUTE_DRY_RUN=0 ROUTE_LANE_TIMEOUT_S=1 ROUTE_STATE_DIR="$ft" \
  "$route" worker "$work/teste.txt" > "$work/out" 2> "$work/err"
echo $? > "$work/code"
set -e
t_elapsed=$(( $(date +%s) - t0 ))
check "642 sem gtimeout: lane lenta cortada pelo wrapper, cli-luna responde" \
  "resposta-codex-gpt-6-luna" "$(cat "$work/out")"
check "642 sem gtimeout: teto externo de 1 s venceu (nao esperou os 10 s)" "1" \
  "$([[ $t_elapsed -lt 6 ]] && echo 1 || echo 0)"
check "642 sem gtimeout: corte registrado como falha da primaria" "1" \
  "$(grep -c '"lane":"codex-luna","ok":false' "$ft/usage.jsonl")"
# Caminho rápido e o heredoc do NIM sobrevivem ao wrapper (stdin herdado intacto).
: > "$nim_log"
set +e
env -i PATH="$work/no-gtimeout-bin" HOME="$HOME" TMPDIR="${TMPDIR:-/tmp}" \
  NVIDIA_API_KEY=test-only ROUTE_DRY_RUN=0 ROUTE_STATE_DIR="$(S)" \
  ROUTE_NIM_URL="http://127.0.0.1:$nim_port/v1/chat/completions" \
  "$route" review "$work/teste.txt" > "$work/out" 2> "$work/err"
echo $? > "$work/code"
set -e
check "642 sem gtimeout: NIM direto responde pelo wrapper (heredoc intacto)" "resposta-nim" "$(cat "$work/out")"

# ---------- 2d2. Teto externo com GNU timeout REAL, sem shim (#642) ----------
# Ação original do #642: rodar sem shim e validar o corte. Quando o host tem
# timeout/gtimeout (Linux — o job repo-sanity do CI roda esta suite num runner
# ubuntu, que tem o binario — ou coreutils explicito), exercita esse caminho do
# with_lane_timeout; sem ele no host, a seção é pulada às claras (o wrapper
# python3 já foi provado acima) — nunca conta como prova do caminho GNU.
real_timeout="$(type -P timeout || type -P gtimeout || true)"
if [[ -n "$real_timeout" ]]; then
  mkdir -p "$work/gnu-bin"
  for tool in bash date cat mktemp chmod mkdir rm dirname sed awk grep tr cut env seq sleep; do
    t="$(type -P "$tool" 2>/dev/null || true)"
    [[ -n "$t" ]] && ln -sf "$t" "$work/gnu-bin/$tool"
  done
  ln -sf "$(type -P python3)" "$work/gnu-bin/python3"
  ln -sf "$real_timeout" "$work/gnu-bin/timeout"
  gt="$(S)"; exhaust_nim "$gt"
  t0=$(date +%s)
  set +e
  env -i PATH="$work/mac-bin:$work/gnu-bin" HOME="$HOME" TMPDIR="${TMPDIR:-/tmp}" \
    FAKE_LOG="$FAKE_LOG" FAKE_PROMPT="$FAKE_PROMPT" FAKE_OMP_SLEEP=10 \
    ROUTE_DRY_RUN=0 ROUTE_LANE_TIMEOUT_S=1 ROUTE_STATE_DIR="$gt" \
    "$route" worker "$work/teste.txt" > "$work/out" 2> "$work/err"
  echo $? > "$work/code"
  set -e
  t_elapsed=$(( $(date +%s) - t0 ))
  check "642 GNU real ($real_timeout): lane lenta cortada, cli-luna responde" \
    "resposta-codex-gpt-6-luna" "$(cat "$work/out")"
  check "642 GNU real: teto de 1 s venceu (nao esperou os 10 s)" "1" \
    "$([[ $t_elapsed -lt 6 ]] && echo 1 || echo 0)"
  check "642 GNU real: corte registrado como falha da primaria" "1" \
    "$(grep -c '"lane":"codex-luna","ok":false' "$gt/usage.jsonl")"
else
  echo "skip 642 GNU real: host sem timeout/gtimeout (rode em Linux ou instale o GNU coreutils para exercitar este caminho)"
fi

# ---------- 2d3. Wrapper python3 encaminha sinal a lane (#642) ----------
# Sem isto, SIGTERM ao grupo do roteador mata o wrapper mas a lane (nova sessão)
# continua órfã até terminar, consumindo cota fora do roteador. O lançador
# espera a lane começar (linha no FAKE_LOG), manda SIGTERM ao grupo inteiro do
# roteador e reporta se ele morreu na hora; o omp falso só grava o prompt DEPOIS
# do sleep, então órfão sobrevivente deixaria o arquivo ao acordar.
cat > "$work/killpg_launcher.py" <<'LAUNCH'
import os, signal, subprocess, sys, time
route, prompt, conf_log, out_path = sys.argv[1:5]
# Arg opcional: arquivo de prontidao extra (ex.: neto ja instalou o SIG_IGN dele).
ready_path = sys.argv[5] if len(sys.argv) > 5 else ""
started = 0
t0 = time.monotonic()
with open(out_path, "w") as out:
    p = subprocess.Popen([route, "worker", prompt], stdout=out, stderr=out,
                         start_new_session=True)
    deadline = time.monotonic() + 15
    while time.monotonic() < deadline:
        try:
            with open(conf_log) as f:
                if "omp -p --model openai-codex/gpt-6-luna" in f.read() and \
                        (not ready_path or os.path.exists(ready_path)):
                    started = 1
                    break
        except FileNotFoundError:
            pass
        if p.poll() is not None:
            break
        time.sleep(0.1)
    print("lane-started=%d" % started, flush=True)
    sig_t = time.monotonic()
    if started:
        os.killpg(p.pid, signal.SIGTERM)
    try:
        rc = p.wait(timeout=10)
    except subprocess.TimeoutExpired:
        print("route-rc=timeout", flush=True)
        os.killpg(p.pid, signal.SIGKILL)
        sys.exit(3)
    print("route-rc=%s after-signal=%.1fs" % (rc, time.monotonic() - sig_t), flush=True)
    sys.exit(0 if time.monotonic() - sig_t < 4 else 4)
LAUNCH
rm -f "$FAKE_PROMPT"; : > "$FAKE_LOG"
sig_st="$(S)"; exhaust_nim "$sig_st"
set +e
env -i PATH="$work/mac-bin:$work/no-gtimeout-bin" HOME="$HOME" TMPDIR="${TMPDIR:-/tmp}" \
  FAKE_LOG="$FAKE_LOG" FAKE_PROMPT="$FAKE_PROMPT" FAKE_OMP_SLEEP=5 \
  ROUTE_DRY_RUN=0 ROUTE_LANE_TIMEOUT_S=600 ROUTE_STATE_DIR="$sig_st" \
  python3 "$work/killpg_launcher.py" "$route" "$work/teste.txt" "$FAKE_LOG" "$work/sig.out" \
  > "$work/sig-launcher.out" 2>&1
sig_code=$?
set -e
check "642 sinal: lane estava em voo quando o grupo foi sinalizado" "lane-started=1" \
  "$(grep -c '^lane-started=1$' "$work/sig-launcher.out" >/dev/null && grep '^lane-started=1$' "$work/sig-launcher.out" || true)"
check "642 sinal: roteador morre na hora apos SIGTERM (nao espera a lane)" "0" "$sig_code"
sleep 5
check "642 sinal: lane via omp nao segue orfa (prompt nunca gravado apos o sleep)" "0" \
  "$([[ -e "$FAKE_PROMPT" ]] && echo 1 || echo 0)"
check "642 sinal: lock liberado (plano seguinte roda no mesmo estado)" "1" \
  "$(has_lane "$(plan "$sig_st" "PATH=$work/mac-bin:$work/no-gtimeout-bin" -- worker)" codex-luna)"

# ---------- 2d4. Lane que ignora o sinal encaminhado (#642) ----------
# Lider com SIGTERM/SIGINT/SIGHUP ignorados (trap '' + herdado pelo python): o
# forward sozinho nao mata ninguem. O wrapper tem de escalar para SIGKILL no
# grupo apos a graca de 5 s. A lane dorme 8 s e so grava o prompt ao acordar, e
# o lancador so sinaliza com a lane em voo (linha no FAKE_LOG): se a lane
# sobrevivesse, o prompt existiria ao fim da janela. Sem assert de tempo de
# saida do roteador: com o lider ignorando o sinal, quem espera o wrapper e o
# bash do roteador (Linux defere o SIGTERM ate o filho sair; macOS sai na hora).
rm -f "$FAKE_PROMPT"; : > "$FAKE_LOG"
ign_st="$(S)"; exhaust_nim "$ign_st"
set +e
env -i PATH="$work/mac-bin:$work/no-gtimeout-bin" HOME="$HOME" TMPDIR="${TMPDIR:-/tmp}" \
  FAKE_LOG="$FAKE_LOG" FAKE_PROMPT="$FAKE_PROMPT" FAKE_OMP_SLEEP=8 FAKE_OMP_IGNORE_TERM=1 \
  ROUTE_DRY_RUN=0 ROUTE_LANE_TIMEOUT_S=600 ROUTE_STATE_DIR="$ign_st" \
  python3 "$work/killpg_launcher.py" "$route" "$work/teste.txt" "$FAKE_LOG" "$work/sig2.out" \
  > "$work/sig2-launcher.out" 2>&1
ign_code=$?
set -e
check "642 sinal ignorado: lane estava em voo quando o grupo foi sinalizado" "lane-started=1" \
  "$(grep -c '^lane-started=1$' "$work/sig2-launcher.out" >/dev/null && grep '^lane-started=1$' "$work/sig2-launcher.out" || true)"
check "642 sinal ignorado: lancador concluiu sem o timeout de 10 s do lancador" "1" \
  "$([[ $ign_code -ne 3 ]] && echo 1 || echo 0)"
sleep 9
check "642 sinal ignorado: lane que ignora SIGTERM morre pelo SIGKILL (prompt nunca gravado)" "0" \
  "$([[ -e "$FAKE_PROMPT" ]] && echo 1 || echo 0)"

# ---------- 2d5. Neto que ignora o sinal, lider obediente (#642) ----------
# O lider morre com o SIGTERM encaminhado, mas o neto (python com SIG_IGN ja
# instalado, provado pelo .gc-ready) sobreviveria no grupo se o wrapper saisse
# na morte do lider. O wrapper tem de matar os sobreviventes do grupo. O neto
# dorme 2 s ate gravar o marcador: morto antes, o arquivo nunca aparece.
rm -f "$FAKE_PROMPT" "$FAKE_PROMPT.gc-ready" "$FAKE_PROMPT.gc-wrote"; : > "$FAKE_LOG"
gc_st="$(S)"; exhaust_nim "$gc_st"
set +e
env -i PATH="$work/mac-bin:$work/no-gtimeout-bin" HOME="$HOME" TMPDIR="${TMPDIR:-/tmp}" \
  FAKE_LOG="$FAKE_LOG" FAKE_PROMPT="$FAKE_PROMPT" FAKE_OMP_SLEEP=6 FAKE_OMP_IGNORE_GC=1 \
  ROUTE_DRY_RUN=0 ROUTE_LANE_TIMEOUT_S=600 ROUTE_STATE_DIR="$gc_st" \
  python3 "$work/killpg_launcher.py" "$route" "$work/teste.txt" "$FAKE_LOG" "$work/sig3.out" \
  "$FAKE_PROMPT.gc-ready" > "$work/sig3-launcher.out" 2>&1
gc_code=$?
set -e
check "642 neto ignorando sinal: lane e neto estavam prontos quando o grupo foi sinalizado" "lane-started=1" \
  "$(grep -c '^lane-started=1$' "$work/sig3-launcher.out" >/dev/null && grep '^lane-started=1$' "$work/sig3-launcher.out" || true)"
check "642 neto ignorando sinal: roteador sai na hora (lider obedeceu)" "0" "$gc_code"
sleep 3
check "642 neto ignorando sinal: sobrevivente do grupo morto (marcador nunca gravado)" "0" \
  "$([[ -e "$FAKE_PROMPT.gc-wrote" ]] && echo 1 || echo 0)"

# ---------- 2e. Concorrência: seleção+registro atômicos sob lock portável (#652) ----------
# Orçamento NIM = 1 e a lane NIM falha (429): serializadas pelo lock, a 1ª execução
# registra a única tentativa e sai 1; a 2ª relê o registro, vê o orçamento cheio e
# sai 75 sem tentar. O prompt DORMIR faz o servidor segurar a resposta por 4 s: a
# janela seleção→registro fica larga o bastante para, sem lock, as duas execuções
# selecionarem a lane antes de qualquer registro (2 tentativas, 2 requisições) —
# o teste não passa por sorte de escalonamento.
conc_st="$(S)"
: > "$nim_log"
set +e
env PATH="$work/cloud-bin" NVIDIA_API_KEY=test-only ROUTE_DRY_RUN=0 ROUTE_NIM_HOURLY_BUDGET=1 \
  ROUTE_NIM_URL="http://127.0.0.1:$nim_port/v1/chat/completions" ROUTE_STATE_DIR="$conc_st" \
  "$route" worker "$work/prompt-lento.txt" > "$work/conc1.out" 2> "$work/conc1.err" &
conc_p1=$!
env PATH="$work/cloud-bin" NVIDIA_API_KEY=test-only ROUTE_DRY_RUN=0 ROUTE_NIM_HOURLY_BUDGET=1 \
  ROUTE_NIM_URL="http://127.0.0.1:$nim_port/v1/chat/completions" ROUTE_STATE_DIR="$conc_st" \
  "$route" worker "$work/prompt-lento.txt" > "$work/conc2.out" 2> "$work/conc2.err" &
conc_p2=$!
wait "$conc_p1"; conc_c1=$?
wait "$conc_p2"; conc_c2=$?
set -e
check "652 concorrencia: exatamente 1 tentativa NIM registrada (orcamento=1)" "1" \
  "$(grep -c '"lane":"nim-lightning"' "$conc_st/usage.jsonl" 2>/dev/null || echo 0)"
check "652 concorrencia: exatamente 1 requisicao lightning chegou ao servidor" "1" \
  "$(grep -c 'nvidia/nemotron-3.5-lightning-30b-a3b' "$nim_log" || true)"
check "652 concorrencia: uma execucao sai 1 e a outra 75 (sem tentativa)" "1 75" \
  "$(printf '%s\n%s\n' "$conc_c1" "$conc_c2" | sort -n | tr '\n' ' ' | sed 's/ $//')"
check "652 concorrencia: nenhum lock orfao (.route.lock-ready*) no estado" "0" \
  "$(ls -a "$conc_st" | grep -c 'route\.lock-ready' || true)"
check "652 concorrencia: exatamente 1 requisicao NIM no servidor" "1" \
  "$(grep -c 'nemotron-3.5-lightning' "$nim_log" || true)"
# Lock livre de verdade após as saídas 1 e 75: LOCK_EX|LOCK_NB adquiri sem esperar.
lock_free="$(python3 -c 'import fcntl,sys; f=open(sys.argv[1],"a+"); fcntl.flock(f, fcntl.LOCK_EX|fcntl.LOCK_NB); print(1)' "$conc_st/route.lock" 2>/dev/null || echo 0)"
check "652 concorrencia: lock livre apos saidas 1 e 75" "1" "$lock_free"
# Execução seguinte no mesmo estado, com teto (shim timeout do cloud-bin): se o lock
# vazasse nas saídas 1/75, ela travaria — o teto vira falha do check, não suíte pendurada.
set +e
env PATH="$work/cloud-bin" NVIDIA_API_KEY=test-only ROUTE_DRY_RUN=0 ROUTE_NIM_HOURLY_BUDGET=1 \
  ROUTE_NIM_URL="http://127.0.0.1:$nim_port/v1/chat/completions" ROUTE_STATE_DIR="$conc_st" \
  "$work/cloud-bin/timeout" 15 "$route" worker "$work/teste.txt" > "$work/out" 2> "$work/err"
echo $? > "$work/code"
set -e
check "652: execucao seguinte no mesmo estado nao trava (orcamento cheio, saida 75)" "75" "$(code_of)"

# ---------- 3. Execução, fallback, recálculo e cooldown ----------
st="$(S)"; exhaust_nim "$st"
route_run "$st" "PATH=$work/mac-bin:$work/cloud-bin" ROUTE_DRY_FAIL="codex-luna" -- worker
check "falha da primaria: codigo 0 e resposta da proxima" "0" "$(code_of)"
check "falha da primaria: registro de falha no uso" "1" \
  "$(grep -c '"lane":"codex-luna","ok":false' "$st/usage.jsonl")"
check "falha da primaria: registro de sucesso da proxima" "1" \
  "$(grep -c '"lane":"cli-luna","ok":true' "$st/usage.jsonl")"
check "falha da primaria: cooldown gravado para a primaria" "1" \
  "$(python3 -c "import json,sys; print(1 if 'codex-luna' in json.load(open(sys.argv[1])) else 0)" "$st/cooldown.json")"

# Cooldown ativo: a primaria sai do plano na próxima chamada.
st2="$(S)"
python3 -c "import json,sys,time; json.dump({'codex-luna': time.time()+1800}, open(sys.argv[1],'w'))" "$st2/cooldown.json" 2>/dev/null || { mkdir -p "$st2"; python3 -c "import json,sys,time; json.dump({'codex-luna': time.time()+1800}, open(sys.argv[1],'w'))" "$st2/cooldown.json"; }
p="$(plan "$st2" "PATH=$work/mac-bin:$work/cloud-bin" -- worker)"
check "cooldown ativo tira a primaria do plano" "0" "$(has_lane "$p" codex-luna)"

# Recálculo com leitura nova do usage após a falha (omp falso sequenciável por arquivo):
# a 1ª leitura (0.10) elege a primária, que falha; a 2ª leitura (0.90) tira as lanes Codex
# restantes — sem reler o usage, cli-luna responderia. NIM esgotado isola o efeito.
seq_file="$work/fake-usage-seq.jsonl"
cat > "$seq_file" <<'SEQEOF'
{"reports":[{"provider":"openai-codex","metadata":{"allowed":true,"limitReached":false},"limits":[{"amount":{"usedFraction":0.10}}]}]}
{"reports":[{"provider":"openai-codex","metadata":{"allowed":true,"limitReached":false},"limits":[{"amount":{"usedFraction":0.90}}]}]}
SEQEOF
rm -f "$seq_file.count"
seq_st="$(S)"; exhaust_nim "$seq_st"
route_run "$seq_st" "PATH=$work/mac-bin:$work/cloud-bin" ROUTE_DRY_FAIL="codex-luna" FAKE_USAGE_SEQ_FILE="$seq_file" -- worker
check "recalculo apos falha: releitura alta do usage tira cli-luna, saida 1" "1" "$(code_of)"
check "recalculo apos falha: nenhuma lane responde" "" "$(cat "$work/out")"
check "recalculo apos falha: cli-luna nao foi tentada" "0" \
  "$(grep -c '"lane":"cli-luna"' "$seq_st/usage.jsonl" || true)"
check "omp falso sequenciavel: duas leituras de usage (contador em arquivo)" "2" "$(cat "$seq_file.count")"

# O mesmo recálculo no caminho REAL (ROUTE_DRY_RUN=0): a primária é o omp falso
# com falha simulada; a releitura alta (0.90) tira as lanes Codex restantes e o
# codex fake nunca é chamado para cli-luna.
rm -f "$seq_file.count"; : > "$FAKE_LOG"
seq_st2="$(S)"; exhaust_nim "$seq_st2"
route_run "$seq_st2" "PATH=$work/mac-bin:$work/cloud-bin" ROUTE_DRY_RUN=0 \
  FAKE_OMP_FAIL="openai-codex/gpt-6-luna" FAKE_USAGE_SEQ_FILE="$seq_file" -- worker
check "643 real: releitura apos falha real tira cli-luna, saida 1" "1" "$(code_of)"
check "643 real: nenhuma resposta em stdout" "" "$(cat "$work/out")"
check "643 real: codex exec de cli-luna nunca foi chamado" "0" \
  "$(grep -c -- 'codex exec -m gpt-6-luna' "$FAKE_LOG" || true)"
check "643 real: falha da primaria (omp) registrada" "1" \
  "$(grep -c '"lane":"codex-luna","ok":false' "$seq_st2/usage.jsonl")"
check "643 real: duas leituras reais de omp usage (contador em arquivo)" "2" "$(cat "$seq_file.count")"

# Todas as lanes falham: saída 1, nada escrito na saída, todas registradas como falha.
st3="$(S)"
route_run "$st3" "PATH=$work/mac-bin:$work/cloud-bin" ROUTE_DRY_FAIL="codex-luna cli-luna nim-lightning codex-luna5" -- worker
check "todas as lanes falham: saida 1" "1" "$(code_of)"
check "todas as lanes falham: nenhuma resposta em stdout" "" "$(cat "$work/out")"
check "todas as lanes falham: quatro falhas registradas" "4" "$(grep -c '"ok":false' "$st3/usage.jsonl")"
check "todas as lanes falham: cooldown gravado para cada uma" "4" \
  "$(python3 -c "import json,sys; print(len(json.load(open(sys.argv[1]))))" "$st3/cooldown.json")"

# ---------- 4. Regras de elegibilidade ----------
usage_one() {  # usage_one <provider> <json de metadata e limites>
  echo "{\"reports\":[{\"provider\":\"$1\",$2}]}"
}
p="$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_USAGE_JSON="$(usage_one openai-codex '"metadata":{"allowed":false,"limitReached":false},"limits":[{"amount":{"usedFraction":0.10}}]')" -- worker)"
check "allowed=false tira o provedor" "0" "$(has_lane "$p" codex-luna)"
p="$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_USAGE_JSON="$(usage_one openai-codex '"metadata":{"allowed":true,"limitReached":true},"limits":[{"amount":{"usedFraction":0.10}}]')" -- worker)"
check "limitReached=true tira o provedor" "0" "$(has_lane "$p" codex-luna)"
p="$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_USAGE_JSON="$(usage_one openai-codex '"metadata":{"allowed":true,"limitReached":false},"limits":[{"amount":{"usedFraction":0.10}},{"amount":{"usedFraction":0.90}}]')" -- worker)"
check "janela mais cheia (0.90) tira o provedor mesmo com outra janela livre" "0" "$(has_lane "$p" codex-luna)"
p="$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_USAGE_JSON="$(echo '{"reports":[{"provider":"openai-codex","metadata":{"allowed":true,"limitReached":false},"limits":[{"amount":{"usedFraction":0.90}}]},{"provider":"openai-codex","metadata":{"allowed":true,"limitReached":false},"limits":[{"amount":{"usedFraction":0.10}}]}]}')" -- worker)"
check "duas contas do Codex: vale a mais carregada (0.90), Codex fora" "0" "$(has_lane "$p" codex-luna)"
p="$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_CODEX_USED=0.70 -- worker)"
check "fronteira: consumo 0.70 (igual à margem) tira o Codex" "0" "$(has_lane "$p" codex-luna)"
p="$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_CODEX_USED=0.69 -- worker)"
check "fronteira: consumo 0.69 (abaixo da margem) mantem o Codex na frente" "1" "$(has_lane "$p" codex-luna)"
p="$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_USAGE_JSON='{"reports":[]}' -- worker)"
check "medicao ausente: nenhuma lane do Codex" "0" "$(has_lane "$p" codex-luna)"
p="$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_USAGE_JSON='nao-e-json' -- worker)"
check "JSON de uso malformado: sem medicao, Codex fora" "0" "$(has_lane "$p" codex-luna)"
st4="$(S)"; mkdir -p "$st4"
python3 - "$st4/usage.jsonl" <<'PY'
import datetime, json, sys
now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
with open(sys.argv[1], "w") as f:
    for _ in range(60):
        f.write(json.dumps({"ts": now, "run_id": "t", "role": "worker", "lane": "nim-lightning", "ok": True}) + "\n")
PY
p="$(plan "$st4" "PATH=$work/mac-bin:$work/cloud-bin" -- worker)"
check "orcamento NIM da hora esgotado: NIM fora do plano" "0" "$(has_lane "$p" nim-lightning)"

# Empate de consumo: a ordem da cadeia decide. Codex 0.20 nas duas lanes que não são primárias.
p="$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" FAKE_CODEX_USED=0.20 -- critical)"
check "empate: primaria, NIM (0,00), depois empate de 0,20 pela ordem da cadeia" \
  "codex-sol nim-lightning cli-sol codex-terra" "$p"

# ---------- 5. Nuvem sem omp ----------
p="$(plan "$(S)" "PATH=$work/cloud-bin" NVIDIA_API_KEY=test-only -- worker)"
check "nuvem worker plano so NIM" "nim-lightning" "$p"
route_run "$(S)" "PATH=$work/cloud-bin" NVIDIA_API_KEY=test-only ROUTE_DRY_RUN=1 -- critical
check "nuvem critical executa so NIM (sem cli)" \
  "dry-run lane=nim-lightning model=nvidia/nvidia/nemotron-3.5-lightning-30b-a3b" "$(cat "$work/out")"
p="$(plan "$(S)" "PATH=$work/cloud-bin" NVIDIA_API_KEY=test-only -- review)"
check "nuvem review plano so NIM-VL" "nim-vl" "$p"

# ---------- 6. Claude nunca aparece ----------
for role in critical leader worker review; do
  for pl in "$(plan "$(S)" "PATH=$work/mac-bin:$work/cloud-bin" -- $role)" "$(plan "$(S)" "PATH=$work/cloud-bin" NVIDIA_API_KEY=test-only -- $role)"; do
    case "$pl" in ERRO_EXECUCAO*) bad "erro de execucao no papel $role"; continue ;; esac
    case " $pl " in *" claude"*) bad "claude apareceu no plano de $role: $pl" ;; esac
  done
done
ok "claude fora de todos os planos (Mac e nuvem, todos os papeis)"

# ---------- 6b. Nuvem sem chave NVIDIA: nenhuma lane elegível, saída 75 ----------
set +e
env PATH="$work/cloud-bin" ROUTE_DRY_RUN=1 ROUTE_STATE_DIR="$(S)" "$route" worker - < "$work/teste.txt" >/dev/null 2>&1
nk=$?
set -e
check "nuvem sem NVIDIA_API_KEY: saida 75 (NIM indisponivel)" "75" "$nk"

# ---------- 7. Margem zero: 75 sem nenhuma tentativa ----------
st5="$(S)"
route_run "$st5" "PATH=$work/mac-bin:$work/cloud-bin" ROUTE_SAFETY=0 ROUTE_DRY_RUN=1 -- worker
check "margem zero sai com 75" "75" "$(code_of)"
check "margem zero: nenhuma tentativa registrada" "no-file" \
  "$(if [[ -f "$st5/usage.jsonl" ]]; then echo has-file; else echo no-file; fi)"
check "margem zero: nenhum cooldown gravado" "no-file" \
  "$(if [[ -f "$st5/cooldown.json" ]]; then echo has-file; else echo no-file; fi)"

echo
if [[ "$fails" -ne 0 ]]; then
  echo "$fails falha(s) de $((n + fails))"
  exit 1
fi
echo "todos os $n testes do roteador passaram"
