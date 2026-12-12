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
