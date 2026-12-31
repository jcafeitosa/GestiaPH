---
title: ADR-052 — Roteador de modelos: balanceamento entre Claude, Codex e NVIDIA NIM
status: accepted
decision_date: 2026-12-11
decided_by: CEO (coordenador) 2026-12-11, revogável por Julio
locale: pt-BR
---

# ADR-052: Roteador de modelos com balanceamento proativo

## Contexto

Os agentes do GestiaPH usam três fontes de capacidade:

- **Claude** pela assinatura Max (`anthropic`), via Claude Code (`claude -p` nas lanes automáticas).
- **Codex / ChatGPT** pelo `omp` com o provedor `openai-codex` ou pelo `codex exec`. Há duas contas, uma free e uma prolite.
- **NVIDIA NIM** pelo `omp`, provedor `nvidia` direto (`https://integrate.api.nvidia.com/v1`). Para o seletor `nvidia/nvidia/<id>`. Sem o prefixo duplo, o modelo pode cair num alias do OpenRouter.

O objetivo do dono do projeto é **nunca bater no limite de nenhum provedor**. Um fallback só depois da falha não basta.

Medições em 2026-12-11 com `omp usage --json`:

- Anthropic: 60% na janela de 7 dias, 28% na de 5 horas.
- Codex: 12% na conta free (30 dias) e 0% na prolite (7 dias).
- OpenRouter: esgotado, com reset em cerca de 30 minutos.
- NIM direto: `nemotron-3-super-120b-a12b` retornou 410 (descontinuado em 2026-10-03). `nemotron-3.5-lightning-30b-a3b` e `nemotron-3.5-super-vl-120b-a12b` responderam OK.
- O 402 de crédito vinha do alias `nvidia/nemotron-3-super-120b-a12b` no OpenRouter, não do endpoint NVIDIA.

## Decisão

1. **Roteamento proativo.** O `scripts/ai/route.sh` lê `omp usage --json` antes de cada chamada. Uma lane só entra se o provedor estiver abaixo de `ROUTE_SAFETY` (padrão 0,70) em todas as janelas. O uso de um provedor é o da melhor conta não bloqueada.
2. **Escolha.** Entre as lanes elegíveis da cadeia do papel, vence a de menor consumo. Em empate, vale a ordem da cadeia.
3. **Papéis.** `critical`, `leader`, `worker` e `review`, cada um com cadeia própria de lanes. Os modelos Codex são os mesmos dos perfis do `codex.sh`.
4. **NVIDIA direto.** O consumo do NVIDIA não aparece em `omp usage`. O roteador estima pela própria contagem de chamadas na última hora sobre `ROUTE_NIM_HOURLY_BUDGET` (padrão 60).
5. **Fallback.** Quando uma chamada falha, a lane entra em cooldown (`ROUTE_COOLDOWN_S`, padrão 1800 s) e o roteador tenta a próxima.
6. **Sem capacidade.** Se nenhuma lane estiver abaixo da margem, o roteador sai com código 75. Quem chama aguarda o reset ou usa um subagente Claude.
7. **Registro.** Cada tentativa grava uma linha em `usage.jsonl` (papel, lane, ok). Não há prompt nem resposta. O registro fica fora do repositório.

## Consequências

- O roteador só enxerga o que o `omp usage` reporta. Para NIM, a estimativa vem da contagem local, não do limite real do provedor.
- Os subagentes Claude nativos das threads não passam pelo roteador. Só as lanes `claude -p` são controladas. A margem de 0,70 vale para a janela mais cheia da conta Max.
- A lista de modelos NIM precisa de revisão periódica, por causa das descontinuações.
- `max_tokens`: o omp 19.4.11 não tem flag por chamada. Ele envia o `maxTokens` do modelo. As lanes NIM escolhidas (`lightning`, 262144, e `vl`, 8192) responderam sem 402 no endpoint direto. Se um modelo estourar crédito, a lane entra em cooldown e o roteador segue.
- Numeração: o ADR-051 já está reservado pelo PR #515. Este ADR usa o 052.

## Alteração 2026-12-11: ordem de escolha e fora do Claude

[DECIDIDO-CEO 2026-12-11, revogável por Julio]. Esta seção altera as decisões 1 a 7 acima:

1. Nuvem, sem `omp`: só NVIDIA NIM (API direta com `NVIDIA_API_KEY`). O Codex CLI não entra na cadeia da nuvem, porque sem `omp` não há medição de cota para ele.
2. Mac, com `omp`: a lane primária do papel vai na frente quando elegível. Primária é `gpt-6.2-sol` para `critical`, `gpt-6.1-terra` para `leader` e `gpt-6-luna` para `worker`. Entre as demais, vale a de menor consumo.
3. `claude` sai da cadeia de todos os papéis. Sem lane elegível, o roteador sai com 75 e o subagente Claude entra como fallback, fora do roteador.

Continuam valendo as demais regras deste ADR: margem `ROUTE_SAFETY` em todas as janelas (a primária só entra se estiver abaixo dela), cooldown após falha e contagem local das tentativas NIM.

Os testes de regressão ficam em `scripts/ai/route-test.sh`, que roda sem chamar modelo (`ROUTE_PLAN_ONLY=1`).

## Endurecimento 2026-12-14: timeout portátil, concorrência e fakes fiéis (#642, #643, #644, #645, #652)

1. **Timeout externo sem GNU coreutils (#642):** `with_lane_timeout` usa `timeout`/`gtimeout` quando existem; sem eles (macOS puro), um wrapper `python3` impõe o mesmo teto — SIGTERM ao grupo da lane, SIGKILL após 5 s, códigos 124/137 (e 128+sinal) — e encaminha SIGTERM/SIGINT/SIGHUP recebidos ao grupo da lane, como o GNU timeout, para nenhuma lane seguir órfã consumindo cota. O handler é registrado antes do spawn (sinal na janela do `Popen` não mata o wrapper deixando a lane sem encaminhamento); sinal encaminhado sem efeito dentro da graça de 5 s (ou um segundo sinal) vira SIGKILL no grupo inteiro, e neto que ignora o sinal mas sobrevive ao líder também é morto — o forward sozinho não basta para lane que ignora o sinal. O stdin é herdado intacto, então o heredoc do NIM direto funciona nos dois caminhos. A suíte prova o corte do teto de 1 s contra lane de 10 s, o forward de sinal via `killpg` (inclusive com líder e neto ignorando o sinal) e, quando o host tem GNU timeout real, o caminho com o binário verdadeiro sem shim; o job `repo-sanity` do CI roda a suíte num runner ubuntu para esse caminho não ficar só em skip de macOS.
2. **Recálculo com leitura real do `omp usage` (#643):** o omp falso é sequenciável por arquivo (JSON por linha, contador em arquivo); a suíte prova que após a falha da primária o roteador relê o consumo antes do fallback — em dry-run e em execução real contra binários falsos — e tira lanes já acima da margem na nova leitura.
3. **Servidor NIM local valida o valor (#644):** o fake exige `Authorization: Bearer test-only` exato e recusa o resto com 401; a suíte prova aceite da chave certa, recusa da errada e que o valor exato trafega sem vazar para log/estado.
4. **Porta 0 do servidor NIM (#645):** o fake liga em porta 0, o sistema atribui uma livre, e o servidor grava a porta real (`server_address`) para o harness ler. Duas instâncias simultâneas (e duas suítes em paralelo) não colidem.
5. **Seleção e registro atômicos entre execuções (#652):** um `flock` portável (`fcntl`, sem `flock(1)`) em `route.lock` é mantido por um processo titular durante seleção, chamada e registro de cada execução; execuções concorrentes no mesmo estado se serializam — a segunda relê o registro/cooldown da primeira antes de selecionar, então o orçamento NIM não estoura por chamadas em voo. O titular observa o pai e libera o lock se o roteador morrer. A suíte prova com duas execuções reais em paralelo e orçamento NIM = 1 (servidor com demora deliberada antes do 429 para sobrepor as janelas): exatamente uma tentativa registrada, saídas 1 e 75.

## Avaliação 2026-12-16: NVIDIA qwen4 testado para leader e review; cadeias mantidas

Motivo: teste dos modelos NVIDIA gratuitos do catálogo do `omp`. Em 2026-12-16 o `openai-codex` estava com limite atingido (`omp usage`), o OpenRouter `:free` com cota diária esgotada (429, reset em ~6 h) e o opencode-go sem chave (`permission_error`). Só o NVIDIA respondia.

1. **Rodada 1 (28 modelos, 3 tarefas fáceis):** 27 passaram em tudo. Não separa qualidade; serviu só para confirmar que respondem.
2. **Rodada 2 (10 candidatos, 3 tarefas difíceis):** raciocínio em vários passos (resposta exata), função com caso de borda (chaves não-hasheáveis) e mensagem es-CO com restrições. Resultado: `nemotron-3.5-lightning-30b-a3b` 3/3 em 10,7 s; `qwen/qwen4-35b-a3b` 3/3 em 13,7 s; `nemotron-3.5-super-vl-120b-a12b` 3/3 em 43,9 s; `mistral-large-4-1t-a52b` 2/3; `nemotron-3-ultra-550b-a55b` 2/3 com timeout.
3. **Carga real de agentes (21 agentes, persona + tarefa de formato, via `scripts/ai/route.sh`):** 21/21 com as cadeias atuais. A validação rodou nas lanes NVIDIA, não em haiku/sonnet: o charter (`docs/time/README.md`, `AGENTS.md`) pede haiku para workers e sonnet para revisões, mas este ADR tirou o Claude de todas as cadeias. Essa divergência é decisão pendente do Julio. Também testado com `nim-qwen` na frente de leader e review: 21/21, mas mediana de 39,0 s contra 14,8 s do `nim-vl` nos 12 papéis leader/review. O ganho de velocidade da rodada 2 não se reproduziu com personas reais.
4. **Decisão:** cadeias mantidas. `worker` e `critical`: `nim-lightning`. `leader` e `review`: `nim-vl`. O `qwen4` não entrou no roteador: sem ganho medido, e a troca aumentaria a latência do papel.
5. **Correção:** `ROUTE_LIST_MODELS=1` não exige mais prompt (antes saía com "prompt vazio" mesmo sem chamar modelo). Coberta por `route-test.sh` (115/115).

Limitações: 3 tarefas por modelo na rodada 2; qualidade de resposta real dos agentes não medida, só formato e persona. OpenRouter `:free` e codex não responderam no teste e ficam fora desta decisão; reavaliar quando voltarem.
