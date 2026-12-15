---
title: ADR-014 — Runtime agente e desktop nativos (sem Orca, sem OpenBot)
status: accepted
ceo_accepted: 2026-12-08
supersedes: ADR-012 (M40 nightly); amends ADR-013; occ debate withdrawn; exclusión OpenBot superseded por ADR-021
locale: pt-BR
---

# ADR-014: Sem Orca nem OpenBot no produto GestiaPH

## Contexto

CEO (2026-12-08): **não** usar **Orca** nem **qualquer OpenBot** no sistema entregue aos clientes:

| Excluído | Repo |
| --- | --- |
| OpenBot nightly | [nightly-labs/openbot](https://github.com/nightly-labs/openbot) |
| OpenBot CopilotKit | [CopilotKit/OpenBot](https://github.com/CopilotKit/OpenBot) |
| Orca | [stablyai/orca](https://github.com/stablyai/orca) como runtime, IDE ou orquestrador **dentro** da plataforma |

Debates OCC / fork M40 / integração Orca↔GAOS ficam **histórico** ([ADR-012](ADR-012-desktop-nightly-openbot.md), [debate OCC](../../archive/2026-12/programa/debates/debate-cto-openbot-cerebro-plataforma.md)).

## Decisión

### 1. Agent OS (M42 GAOS) — **100% nativo GestiaPH**

| Componente | Implementación |
| --- | --- |
| Orquestador | `apps/api` (Bun + Elysia) |
| Cola | Redis streams |
| Workers | Processos/workers Bun en `apps/api` o `apps/worker` |
| Tools PH | `packages/contracts` + registry Zod, RLS ADR-001 |
| Auditoría | PostgreSQL `AiRun`, `ToolCall`, `AiSuggestion` |
| UI web M19 | `apps/web` — **sin** fork OpenBot; CopilotKit **opcional** solo como librería UI si entra en stack-catalog (no runtime OpenBot) |

**Prohibido en producción cliente:** embed/fork OpenBot no monorepo, deploy Helm OpenBot **GestiaPH**, sidecar Orca. **Permitido:** [plugin oficial ADR-015](ADR-015-integracao-openbot-plugin.md) no host OpenBot do cliente.

### 2. Desktop M40 — **nativo, sin fork OpenBot**

| Antes (ADR-012) | Ahora |
| --- | --- |
| Fork nightly Electron | **`apps/desktop/` propio** (Tauri o Electron + WebView `apps/web`) |
| SolidJS upstream | Mismo stack que SPA web (definir en E5; preferir uma stack) |
| OpenBot host | Opcional via **plugin** ADR-015 (não fork) |

Capacidades DSK-01…05 se mantêm; implementação **GestiaPH**, não subtree upstream.

### 3. Orca

| Ámbito | Regla |
| --- | --- |
| **Produto** (API, web, desktop, móvel, workers negócio) | **Proibido** Orca |
| **Repos / docs** | Referência histórica a workers documentais CEO não implica Orca no runtime cliente |

Orquestração interna da equipa que documenta o programa **não** faz parte da arquitetura de entrega L1/L2.

### 4. Protocolos cliente → GAOS

| Cliente | Protocolo |
| --- | --- |
| `apps/web` M19 | REST + SSE `/v1/ai/*` |
| M40 | Idem + notificações OS nativas |
| WhatsApp | Worker Baileys ADR-010 → GAOS interno |
| Mobile iOS/Android | API REST + push |

## Consequências

| + | − |
| --- | --- |
| Um stack, uma marca, um audit trail | Reimplementar fila/notificações desktop (não herdar nightly) |
| Sem licença NC / Intelligence / mgmt CopilotKit | Prazo M40 maior que fork |
| ADR-001 simples | Sem «agent IDE» para cliente |

## Gates

- **G-AGENT-OS** — GAOS nativo G1+G2 antes de marketing «agentes»
- **G-DESKTOP-CLIENT** — M40 sobre ADR-014, não ADR-012

## Referencias

- [ADR-013](ADR-013-agent-os-platform-runtime.md) (alineado a nativo)
- [modulo-agent-os-plataforma.md](../../product/modulo-agent-os-plataforma.md)
- [modulo-cliente-escritorio.md](../../product/modulo-cliente-escritorio.md)