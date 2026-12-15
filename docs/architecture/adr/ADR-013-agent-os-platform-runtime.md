---
title: ADR-013 — GestiaPH Agent OS (GAOS) runtime plataforma
status: accepted
ceo_accepted: 2026-12-08
locale: pt-BR
module: M19 extensión / M42
---

# ADR-013: Agent OS na plataforma (GAOS)

## Contexto

CEO exige **SO de agentes na plataforma** ([GAOS](ADR-013-agent-os-platform-runtime.md)) **nativo** para web/WhatsApp/mobile, **mais** integração **[OpenBot via plugin](ADR-015-integracao-openbot-plugin.md)** (host externo, sem fork). Sem Orca no produto ([ADR-014](ADR-014-runtime-nativo-sem-orca-openbot.md)).

## Decisión

### 1. GAOS — componentes (fonte de verdade na API)

**Implementação:** código GestiaPH (Bun/Elysia workers, filas Redis, tools Zod PH); **sem** fork OpenBot nem Orca.

| Componente | Responsabilidade | Store |
| --- | --- | --- |
| **Orchestrator** | Criar/pausar/cancelar runs; política por rol | PostgreSQL |
| **Job queue** | FIFO + prioridade; retry; dead-letter | Redis streams |
| **Agent workers** | Executar passos LLM + tools (stateless pods) | — |
| **Tool registry** | Schemas Zod; allowlist por `tenant`/`role` | Código + DB config |
| **RAG** | M16 + FAQ por `coproperty_id` | PostgreSQL / vector |
| **AiRun audit** | `AiRun`, `ToolCall`, `AiSuggestion` | PostgreSQL append-only |
| **Channel adapter** | Web SSE, desktop, WhatsApp → mesma API | — |

### 2. Protocolos cliente

| Cliente | Protocolo | Notas |
| --- | --- | --- |
| `apps/web` M19 | SSE + REST `/v1/ai/*` | Canónico |
| M40 nativo ADR-014 | SSE + WebView `apps/web` | Sem runtime OpenBot |
| Baileys worker | Internal queue consumer | ADR-010 |

`POST /v1/ai/*` + SSE canónicos. Endpoint OpenAI-compatible **opcional** para integradores — mesmo orchestrator GAOS.

**UI M19:** `apps/web`; librería CopilotKit **opcional** (não é OpenBot); sem AG-UI/OpenBot server.

### 3. Políticas (não negociáveis)

1. **ADR-001:** todo tool call com `tenant_id` + `coproperty_id` quando aplica.
2. **ADR-008:** side effects só após `accepted_by_user_id` ou policy aprovação M35/M36.
3. **Sem** `danger-full-access` em workers cloud.
4. **Limites** por plano: `max_parallel_runs`, `max_tokens_day` (CFO config).

### 4. Relación M40 (ADR-014)

- App escrito própria: notificações OS + painel asistente → **GAOS**.
- Sem Computer Use em cliente; sem providers CLI externos.

> **Emenda (ADR-023, 2026-12-09):** a parte "sem Computer Use" fica revogada. Computer Use roda no servidor (contêiner do fork, ADR-021), nunca no cliente. Providers CLI externos continuam fora.

### 5. Orca / OpenBot

- **Orca:** proibido no produto.
- **OpenBot:** só como **host** + [plugin ADR-015](ADR-015-integracao-openbot-plugin.md); GAOS cobre quem não usa OpenBot.

## Consequências

| + | − |
| --- | --- |
| Um audit trail; competição «agent platform» real | Engenharia E5 substancial |
| nightly/Orca desacoplados do tenant brain | Dois UIs (Solid desktop, React web) |
| Alinha G-IA / crítico human-in-the-loop | Latência vs agente 100% local |

## Gates

- **G-IA** — estender critérios para `AiRun` production
- **G-AGENT-OS** — novo ([critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md))
- **G-DESKTOP-CLIENT** — M40 só GA após GAOS G1+G2

## Estado

**Accepted** documental; implementação **E5** pós E1 web estável.

## Referencias

- [modulo-agent-os-plataforma.md](../../product/modulo-agent-os-plataforma.md)
- [modulo-ia-canales-multicanal.md](../../product/modulo-ia-canales-multicanal.md)
- [ADR-008](ADR-008-ia-assistants.md) — atualizar quando GAOS GA