---
title: Debate CEO — Sem Orca e sem OpenBot no produto
status: accepted
ceo_accepted: 2026-12-08
locale: pt-BR
supersedes_debates:
  - debate-cto-openbot-cerebro-plataforma.md
  - debate-cto-m40-orca-vs-nightly.md
adr: ADR-014
---

# Decisão — Runtime só GestiaPH

**Mandato owner:** «Não usaríamos Orca nem nenhum dos dois OpenBot.»

## Esclarecimento

| Item | No produto L1/L2/L0 entregue |
| --- | --- |
| nightly-labs/openbot | **Não** fork/embed; **Sim** host + [plugin ADR-015](../../../../architecture/adr/ADR-015-integracao-openbot-plugin.md) |
| CopilotKit/OpenBot (repo) | **Não** deploy; MCP P2 mesmo plugin |
| stablyai/orca | **Não** (runtime, desktop M41, PAT tools GA) |

## O que fica

| Peça | Solução |
| --- | --- |
| **Cérebro agentes M42** | **GAOS nativo** `apps/api` + Redis + PostgreSQL |
| **M40 Escritorio** | App **própria** WebView + notificações → GAOS |
| **M19** | SPA `apps/web` → GAOS |
| **CopilotKit** (`@copilotkit/*`) | **Opcional** só libreria UI em web — **não** é OpenBot; CFO/CTO pin antes de E5 |

## Crítico

- Reimplementar cola desktop sem nightly = esforço E5 real.
- Marketing não pode citar OpenBot/Orca como «powered by».

## Veredicto

**GO** ADR-014 · **NO-GO** ADR-012 implementação fork · **Retirado** OCC / Orca↔GAOS