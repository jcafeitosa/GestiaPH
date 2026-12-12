---
title: Debate CTO — OpenBot via plugin (não fork)
status: accepted
ceo_accepted: 2026-12-08
locale: pt-BR
adr: ADR-015
---

# Debate — Integrar com OpenBot por plugin

**Ideia CEO:** preparar a plataforma para **integração OpenBot via plugin** — host terceiro, GestiaPH como extensão oficial.

## Rodada 1 — Porquê melhor que fork

| Fork/embed | Plugin |
| --- | --- |
| 12k ficheiros, releases diárias | Pacote `@gestiaph/openbot-plugin` versionado |
| Licença NC / Intelligence alheia | Só MIT/API nossa |
| Dois produtos | Um SaaS + listing marketplace |
| Equipa mantém Electron | Equipa mantém PH + contratos tools |

### Crítico

- Admin sem OpenBot instalado **não** perde funcionalidade — web GAOS obrigatório.

### Decisión

**GO** plugin + API prep; **NO-GO** fork.

## Rodada 2 — nightly vs CopilotKit host

| | nightly | CopilotKit/OpenBot |
| --- | --- | --- |
| Marketplace `/plugins` | Sim | MCP template |
| Prioridade GestiaPH | **P1** | P2 mesmo código MCP |

### Decisión

Spike e listing **nightly** primeiro.

## Rodada 3 — GAOS vs plugin

| Superfície | Motor |
| --- | --- |
| Web M19, WhatsApp | **GAOS** |
| OpenBot instalado | Host LLM + **plugin tools → API** |

Auditoria unificada em PostgreSQL (`source: gaos | openbot-plugin`).

## Rodada 4 — Doc oficial nightly (2026-12-08)

| Facto upstream | Implicação GestiaPH |
| --- | --- |
| Plugin = MCP host-global + skills per agent | `plugin.json` + `SKILL.md` no monorepo → PR catálogo |
| Auth `link` = McpOAuth + loopback 28417 | Metadata em `/.well-known/*` + OAuth E5 |
| Install nunca via deep link sózinho | Marketing es-CO: «Instalar en OpenBot» |
| `test:mcp-catalog` para HTTP OAuth | Gate antes de PR upstream |

Ver [openbot-doc-oficial-resumo.md](../../../../engineering/openbot-doc-oficial-resumo.md).

## Veredicto

**ADR-015** + **ADR-016** (MCP canónico `/v1/agents/mcp`, A2A Agent Card) · `packages/openbot-plugin` · [plano E5](../plano-integracao-openbot-plugin-e5.md) · gate **G-OPENBOT-PLUGIN**