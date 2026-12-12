---
title: ADR-012 — Cliente desktop fork nightly-labs/openbot
status: superseded
superseded_by: ADR-014-runtime-nativo-sem-orca-openbot.md
ceo_accepted: 2026-12-08
supersedes: ADR-011 (upstream CopilotKit; patrón thin client sigue válido)
locale: pt-BR
decision_date: 2026-12-08
---

# ADR-012: GestiaPH Escritorio (M40) — base nightly-labs/openbot

> **Superseded (CEO 2026-12-08):** M40 **nativo** sem fork OpenBot — [ADR-014](ADR-014-runtime-nativo-sem-orca-openbot.md).

## Contexto

CEO ordenó **viabilizar** [nightly-labs/openbot](https://github.com/nightly-labs/openbot) por cobertura superior de **shell desktop** (instaladores, notificaciones, colas, browser panel, plugins, móvil/web satélite). CopilotKit/OpenBot (ADR-011) no alcanza la mitad de esas capacidades sin reimplementar.

**Licencia:** excluida del gate de decisión (CEO 2026-12-08).

Debates: [viabilidad](../../engineering/desktop-nightly-openbot-viabilidad.md), [comparación upstreams](../../archive/2026-12/programa/debates/debate-cto-m40-comparacao-openbot-upstreams.md).

## Decisión

### 1. Upstream canónico M40

| Antes (ADR-011) | Ahora |
| --- | --- |
| CopilotKit/OpenBot fork `app/` | **nightly-labs/openbot** fork en `apps/desktop/` |

ADR-011 permanece como referencia histórica (API única, sin segundo backend negocio).

### 2. Qué tomamos del upstream

- Electron + **electron-vite** + empaquetado (`electron-builder.yml`).
- Renderer **SolidJS** (mantener; no portar a React en v1).
- Infra notificaciones, updates, browser panel, side panel, colas.
- Sistema **plugins/skills/MCP** para tools GestiaPH.
- Patrones **web-client** opcionales (P-ADM sin install).

### 3. Qué no llevamos a clientes GestiaPH (build `OPENBOT_DISTRIBUTION=gestiaph`)

- Cuenta obligatoria Cloudflare / billing OpenBot.
- Agentes con `danger-full-access` en perfiles P-ADM/P-COP GA.
- **Computer Use** / remote desktop (v1).

> **Emenda (ADR-023, 2026-12-09):** exclusão de Computer Use revogada. Computer Use é capacidade do sistema, executada no contêiner do fork OpenBot no servidor (ADR-021), nunca no cliente. Remote desktop permanece fora.
- Joined servers a hosts OpenBot de terceros.
- Providers Codex/Claude/etc. en GA — solo **GestiaPH Assistant** + endpoint propio (M19); otros providers opt-in enterprise interno.

### 4. Integración

- **Auth:** Better Auth (`apps/api`); deep link `gestiaph://`; sin sustituir RLS.
- **Negocio:** HTTP tools + WebView `apps/web`; PostgreSQL solo en API.
- **IA:** `apps/api` expone chat **OpenAI-compatible** y/o ACP GestiaPH; M19 orquesta RAG tenant.
- **Eventos:** MQTT/SSE API → notificaciones desktop (DSK-03).

### 5. Monorepo

- `apps/desktop/` = subtree/submodule nightly con patches GestiaPH.
- `packages/gestiaph-openbot-plugin/` — tools allowlist PH.

## Consecuencias

| + | − |
| --- | --- |
| Time-to-market instalador y UX madura | Mantener fork grande vs upstream diario |
| Colas/tasks alineables M11 | Stack SolidJS adicional |
| Plugin path para integraciones | Spike obligatorio antes de GA |
| Paridad perceptiva con «workspace IA» moderno | Superficie seguridad IPC (tests upstream) |

## Gates

- **G-DESKTOP-CLIENT** (actualizado con perfil `gestiaph`)
- **G-IA**, **G-DESKTOP-NIGHTLY-SYNC** (nuevo, doc en crítico)

## Implementación

Documental **accepted**; código tras spike S1–S5 en [plano viabilidad](../../engineering/desktop-nightly-openbot-viabilidad.md).

## Referencias

- [modulo-cliente-escritorio.md](../../product/modulo-cliente-escritorio.md)
- [stack-catalog](../../engineering/stack-catalog.md)