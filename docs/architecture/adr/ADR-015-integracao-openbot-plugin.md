---
title: ADR-015 — GestiaPH como plugin OpenBot (host externo)
status: accepted
amended_in_part_by: ADR-055
ceo_accepted: 2026-12-08
amends: ADR-014, ADR-013
locale: pt-BR
upstream_host: nightly-labs/openbot
upstream_alt: CopilotKit/OpenBot (MCP)
---

# ADR-015: Plataforma preparada para OpenBot via plugin

## Contexto

CEO: em vez de fork/embed OpenBot ou Orca **dentro** do monorepo, **preparar `apps/api` + pacote plugin** para clientes que usam **[nightly-labs/openbot](https://github.com/nightly-labs/openbot)** (marketplace `/plugins`, skills, tools) como **host** do workspace de agentes.

**Verdade de negócio:** PostgreSQL GestiaPH, RLS ADR-001, Wompi/DIAN — **inalterável**.

**OpenBot:** shell (desktop/web), filas UI, marketplace — **fora** do nosso deploy; liga-se por **plugin oficial GestiaPH**.

## Decisión

### 1. O que GestiaPH implementa

| Artefacto | Local | Função |
| --- | --- | --- |
| **Plugin** | `packages/openbot-plugin/` | Tools + auth + manifest; publicar marketplace nightly |
| **API integração** | `apps/api` `/v1/integrations/openbot/*` | OAuth/PAT, consent scope, auditoria |
| **Tool registry** | Partilhado com GAOS M42 | Mesmas operações PH; um contrato Zod |
| **Web + mobile** | Canónicos | Não exigem OpenBot |
| **M40** | **Opcional:** docs «OpenBot + plugin» **ou** app nativa ADR-014 | Dois canais, mesma API |

### 2. O que **não** fazemos

| Proibido | Motivo |
| --- | --- |
| Fork/subtree OpenBot no monorepo | ADR-012 retirado |
| Segundo Postgres de negócio no host | Ledger só GestiaPH |
| `danger-full-access` em tools plugin GA | CSO |
| Orca no produto | ADR-014 |
| Plugin sem `coproperty_id` em tool mutável | ADR-001 |

### 3. Autenticação plugin

```mermaid
sequenceDiagram
  participant OB as OpenBot host
  participant PLG as Plugin GestiaPH
  participant API as apps/api
  participant BA as Better Auth
  OB->>PLG: invoke tool
  PLG->>API: HTTPS Bearer PAT ou OAuth access_token
  API->>BA: validate + tenant scope
  API-->>PLG: JSON tool result (RLS)
  PLG-->>OB: MCP/ACP payload
```

| Modo | Uso |
| --- | --- |
| **OAuth 2.0** (authorization code + PKCE) | Instalação marketplace; refresh |
| **PAT** `gpt_*` scoped | CI / power user P-ADM (rotação 90d) |
| Headers | `Authorization`, `X-Coproperty-Id`, `X-Tenant-Id` |

### 4. Tools v1 (allowlist GA)

| Tool id | Tipo | Módulo |
| --- | --- | --- |
| `gestiaph_list_coproperties` | read | M1 |
| `gestiaph_list_pqrs_open` | read | M5 |
| `gestiaph_portfolio_summary` | read | M8 |
| `gestiaph_draft_pqrs_reply` | suggest | M5/M19 |
| `gestiaph_open_portal_pin` | action (deep link) | M14 |

Writes fiscais/cobro: só via **suggest** + confirmação web/M35 — plugin **não** auto-aplica.

### 5. Host alvo

| Host | Integração | Prioridade |
| --- | --- | --- |
| **nightly OpenBot** | App marketplace + MCP/skills ([marketplace apps](https://github.com/nightly-labs/openbot)) | **P1** |
| **CopilotKit/OpenBot** | Conector MCP URL (doc apenas) | **P2** investigação |

GAOS M42 continua para **inbox web**, WhatsApp e clientes **sem** OpenBot instalado.

### 6. M42 + plugin

| Caminho | Orquestração IA |
| --- | --- |
| Utilizador só `apps/web` | GAOS `/v1/ai/*` |
| Utilizador OpenBot + plugin | Loop agente **no host**; LLM conforme admin OpenBot; **tools** = plugin → API |
| Auditoria | `IntegrationAudit` + `ToolCall` em PG (origem `openbot-plugin`) |

## Gates

- **G-OPENBOT-PLUGIN** — OAuth, 5 tools read, listagem marketplace draft, Legal copy es-CO
- **G-AGENT-OS** — registry partilhado antes de tools plugin em GA

## Consequências

| + | − |
| --- | --- |
| Desktop maduro sem fork | Dependência UX/host terceiro |
| Marketplace descoberta | Versão OpenBot do cliente |
| API única | Dois sítios de «assistente» (web vs OpenBot) — copy clara es-CO |

## Referencias

- [integracion-openbot-plugin.md](../../engineering/integracion-openbot-plugin.md)
- [ADR-014](ADR-014-runtime-nativo-sem-orca-openbot.md) — desktop nativo opcional
- [ADR-013](ADR-013-agent-os-platform-runtime.md)