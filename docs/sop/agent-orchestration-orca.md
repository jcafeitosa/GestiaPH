---
title: SOP — Agentes CEO e Orca (skills obrigatórias)
status: accepted
locale: pt-BR
---

# Orquestração de workers GestiaPH

Todo **coordenador CEO** ou agente que dispare trabalho em paralelo no programa GestiaPH **deve** seguir as skills instaladas — não improvisar `git worktree` ou subagentes genéricos no lugar de Orca.

## Skills (ler antes de agir)

| Skill | Quando | Comando de carga |
| --- | --- | --- |
| **orchestration** | Workers supervisionados, `worker-start`, merge `worker_done`, `send`/`reply` | `orca skills get orchestration` (ou `skill://orchestration` no agente) |
| **orca-cli** | Handoff sem retorno, `worktree create`, ler terminal/agente, browser Orca | `orca skills get orca-cli` |

Regra **orchestration:** após `worker-start`, **encerrar o turno** do coordenador; Orca acorda com `worker_done`. Não fazer poll manual. Usar `orca orchestration worker-show`, `worker-read`, `check`.

## Fluxo CEO (programa doc-only)

1. Mandato em [ceo-orquestracao.md](../archive/2026-12/programa/ceo-orquestracao.md) — sem `apps/` até gate 4.
2. Spec do worker em [docs/programa/workers/spec-&lt;role&gt;.md](../archive/2026-12/programa/workers).
3. `orca orchestration run-use` (run vigente, ex. `run_977cafea0571`).
4. `orca orchestration worker-start --environment local --run &lt;runId&gt; --spec-file docs/programa/workers/spec-coo.md --agent omp --worktree new-child --name gestiaph-coo-&lt;sufixo&gt; --task-title "..."`
5. Até **~4 workers** por comando shell paralelo (ver `references/parallel-start.md` na skill).
6. Ao acordar: `worker-show` → merge `docs/` na **main** → atualizar [ceo-orquestracao.md](../archive/2026-12/programa/ceo-orquestracao.md) registro dispatch.
7. `orca orchestration worker-release --dispatch &lt;id&gt;` quando reclaimable.

## Gates projeto (outras skills / SOP)

| Gate | SOP |
| --- | --- |
| OpenKnowledge | [openknowledge-graphify.md](openknowledge-graphify.md) — `brain/index.md` antes de specs longas |
| Graphify | `bun run graphify:check` antes de exploração em massa |
| Stacks | [agent-stack-policy.md](agent-stack-policy.md) + [stack-catalog.md](../engineering/stack-catalog.md) |

## Proibido

- `worker-start` duplicado após falha sem ler `failedStage` / recovery da skill.
- Steer worker via PTY raw — usar `orchestration send --to dispatch:&lt;id&gt;`.
- Código em `apps/` por workers do programa salvo gate 4 explícito do owner.

## Referências

- [equipe-contratada.md](../archive/2026-12/programa/equipe-contratada.md)
- [roadmap-programa-continuidade.md](../archive/2026-12/programa/roadmap-programa-continuidade.md)