---
title: Plano E5 — plugin OpenBot GestiaPH
status: accepted
locale: pt-BR
adr: ADR-015, ADR-016
gate: G-OPENBOT-PLUGIN
---

# Plano — debatido e alinhado à doc oficial

## Fase 0 — Documentação (fechado)

- [x] ADR-015, debate estratégia, resumo doc oficial
- [x] `plugin.json` + `SKILL.md` modelo no monorepo
- [ ] Legal: disclaimers marketplace + políticas URL

## Fase 1 — API OAuth MCP (S-OPENBOT-2)

| # | Entrega | Critério |
| --- | --- | --- |
| 1.1 | `/.well-known/oauth-protected-resource` | Metadata válida (smoke OpenBot) |
| 1.2 | Authorization server (Better Auth extension) | PKCE S256, refresh |
| 1.3 | Aceitar CIMD OpenBot ou dynamic registration | Teste loopback 28417 |
| 1.4 | PAT scoped `integration:openbot` (dev) | Header em MCP |

## Fase 2 — MCP HTTP (S-OPENBOT-3)

| # | Entrega | Critério |
| --- | --- | --- |
| 2.1 | `POST\|GET /v1/agents/mcp` Streamable HTTP (`2025-06-18`) | `initialize`, `tools/list`, `tools/call` · RFC 9728 401 |
| 2.1b | `GET /.well-known/agent-card.json` (A2A) | Skills ↔ `gestiaph_*` |
| 2.2 | Tools v1 read + suggest | RLS + audit |
| 2.3 | `bun run test:mcp-catalog` equivalente interno | 401 sem token (any method) |

## Fase 3 — Pacote stdio (dev)

| # | Entrega | Critério |
| --- | --- | --- |
| 3.1 | `@gestiaph/openbot-plugin` stdio MCP | OpenBot install local stdio |
| 3.2 | Env `GESTIAPH_API_URL`, `GESTIAPH_PAT` | E2E manual |

## Fase 4 — Marketplace upstream

| # | Entrega | Critério |
| --- | --- | --- |
| 4.1 | PR `nightly-labs/openbot` plugin-catalog | CI `marketplace:build:plugins --check` |
| 4.2 | Página `openbot.run/plugins/gestiaph` | Após deploy upstream |
| 4.3 | Deep link marketing es-CO | Só abre listing |

## Fase 5 — GAOS alinhado

| # | Entrega | Critério |
| --- | --- | --- |
| 5.1 | Registry Zod partilhado web + MCP | Uma fonte |
| 5.2 | `IntegrationAudit` origem `openbot` | G-AGENT-OS |

## Riscos (Crítico)

| Risco | Mitigação |
| --- | --- |
| OAuth MCP complexo | PAT só dev; GA só após Legal |
| Catálogo upstream lento | Sideload stdio + link público depois |
| Dois assistentes (web vs OpenBot) | Copy es-CO: «Opcional Escritorio OpenBot» |