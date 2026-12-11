---
title: ADR-052 — Roteador de modelos: balanceamento entre Claude, Codex e NVIDIA NIM
status: proposed
decision_date: 2026-12-11
decided_by: CEO (coordenador), a aceitar; revogável por Julio
locale: pt-BR
---

# ADR-052: Roteador de modelos com balanceamento proativo

## Contexto

Os agentes do GestiaPH usam três fontes de capacidade:

- **Claude** pela assinatura Max (`anthropic`), via Claude Code (`claude -p` nas lanes automáticas).
- **Codex / ChatGPT** pelo `omp` com o provedor `openai-codex` ou pelo `codex exec`. Há duas contas, uma free e uma prolite.
- **NVIDIA NIM** pelo `omp` (`nvidia/...`). Na prática a cobrança aparece no OpenRouter.

O objetivo do dono do projeto é **nunca bater no limite de nenhum provedor**. Um fallback só depois da falha não basta.

Medições em 2026-12-11 com `omp usage --json`:

- Anthropic: 60% na janela de 7 dias, 28% na de 5 horas.
- Codex: 12% na conta free (30 dias) e 0% na prolite (7 dias).
- OpenRouter: esgotado, com reset em cerca de 30 minutos.
- NIM: dois modelos retornaram 410 (descontinuados em 2026-08-26). Modelos grandes retornaram 402 porque o pedido reserva `max_tokens` acima do crédito.

## Decisão

1. **Roteamento proativo.** O `scripts/ai/route.sh` lê `omp usage --json` antes de cada chamada. Uma lane só entra se o provedor estiver abaixo de `ROUTE_SAFETY` (padrão 0,70) em todas as janelas. O uso de um provedor é o da melhor conta não bloqueada.
2. **Escolha.** Entre as lanes elegíveis da cadeia do papel, vence a de menor consumo. Em empate, vale a ordem da cadeia.
3. **Papéis.** `critical`, `leader`, `worker` e `review`, cada um com cadeia própria de lanes. Os modelos Codex são os mesmos dos perfis do `codex.sh`.
4. **Fallback.** Quando uma chamada falha, a lane entra em cooldown (`ROUTE_COOLDOWN_S`, padrão 1800 s) e o roteador tenta a próxima.
5. **Sem capacidade.** Se nenhuma lane estiver abaixo da margem, o roteador sai com código 75. Quem chama aguarda o reset ou usa um subagente Claude.
6. **Registro.** Cada tentativa grava uma linha em `usage.jsonl` (papel, lane, ok). Não há prompt nem resposta. O registro fica fora do repositório.

## Consequências

- O roteador só enxerga o que o `omp usage` reporta. Se o NIM não passar pelo OpenRouter, a regra de consumo dele está errada e precisa ser corrigida.
- Os subagentes Claude nativos das threads não passam pelo roteador. Só as lanes `claude -p` são controladas. A margem de 0,70 vale para a janela mais cheia da conta Max.
- A lista de modelos NIM precisa de revisão periódica, por causa das descontinuações.
- Pendente: definir `max_tokens` por lane NIM para não estourar o crédito.
- Numeração: o ADR-051 já está reservado pelo PR #515. Este ADR usa o 052.
