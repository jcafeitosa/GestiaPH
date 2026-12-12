---
title: ADR-011 — Cliente desktop (fork seletivo OpenBot)
status: superseded
superseded_by: ADR-012
ceo_accepted: 2026-12-08
locale: pt-BR
decision_date: 2026-12-08
---

> **Supersedido (CEO 2026-12-08):** upstream M40 pasa a [nightly-labs/openbot](ADR-012-desktop-nightly-openbot.md). Las reglas «API única / sin segundo backend negocio» se mantienen.

# ADR-011: Desktop SaaS via fork CopilotKit/OpenBot

## Contexto

[OpenBot](https://github.com/CopilotKit/OpenBot) ofrece cliente Mac/Windows, UI React y patrones CopilotKit/AG-UI. GestiaPH necesita **app de escritorio** para administradoras y operación fija (M40), sin segundo backend ni ruptura ADR-001 ([debate](../../archive/2026-12/programa/debates/debate-cto-m40-desktop-openbot.md)).

### Alternativas consideradas (CEO 2026-12-08)

| Upstream | Veredicto | Motivo |
| --- | --- | --- |
| **[nightly-labs/openbot](https://github.com/nightly-labs/openbot)** | **Rechazado (técnico)** | Desktop maduro pero núcleo = agentes CLI locales + `danger-full-access`; no encaja portal PH multi-tenant sin vaciar el producto. Licencia **no** usada como criterio (CEO 2026-12-08). [debate](../../archive/2026-12/programa/debates/debate-cto-m40-comparacao-openbot-upstreams.md) |
| **Tauri/Electron + WebView `apps/web` solamente** | Plan B | Sin fork OpenBot |
| **CopilotKit/OpenBot** | **Elegido** | Fork selectivo `app/` + AG-UI M19 / API única ADR-001 |

## Decisión

### 1. Estrategia de fork — **selectiva (thin client)**

| Tomar del upstream (MIT) | No llevar a producción cliente |
| --- | --- |
| Empaquetado desktop (Electron o el que use `app/`) | `server/` Hono como API de negocio |
| Patrones UI chat / aprobaciones (adaptar) | PostgreSQL OpenBot dedicado |
| Estructura `app/` React+Vite como base `apps/desktop/` | Bots con Chromium y `agent-computer` |
| OpenAPI client codegen pattern (referencia) | CopilotKit Intelligence embebido obligatorio |

### 2. Integración canónica

- **Auth:** Better Auth — mismas cookies / deep link que `apps/web` (`trustedOrigins` + desktop custom protocol `gestiaph://`).
- **Datos:** solo `https://api.gestiaph.co` (Elysia); header `X-Coproperty-Id`; RLS sin lógica duplicada en desktop.
- **UI negocio:** WebView a `app.gestiaph.co` **o** React nativo compartiendo `packages/contracts` (decisión D2 del plano).
- **IA M19:** endpoint **AG-UI** en `apps/api` (nuevo); UI CopilotKit en desktop consume ese endpoint — **no** el runtime OpenBot server.

### 3. Repositorio

- Monorepo: **`apps/desktop/`** (fork mantenido con `upstream` remote `CopilotKit/OpenBot`, subtree o merge periódico de `app/`).
- NOTICE MIT + lista de cambios GestiaPH en About.

### 4. Licencia Intelligence

- MVP desktop **sin** Intelligence bundled.
- Fase enterprise: licencia CopilotKit evaluada por CFO; no comprometer GA comercial hasta contrato.

### 5. Producto

- Módulo **M40** — [modulo-cliente-escritorio.md](../../product/modulo-cliente-escritorio.md).
- Nombre comercial es-CO: **GestiaPH Escritorio**.

## Consecuencias

| Positivo | Negativo |
| --- | --- |
| Time-to-market UI asistente | Mantener sync com upstream OpenBot |
| Experiencia OS-native | + superfície segurança (G-DESKTOP-CLIENT) |
| Paridade UX IA sin reinventar chat | AG-UI em Elysia = trabalho E5+ |

## Gates

- **G-DESKTOP-CLIENT** — [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md)
- **G-IA** — features IA-02+ no desktop GA sin dictamen

## Estado implementação

Documental **accepted**; código **gated** (épica **E5 ext.** / M40).

## Referencias

- [Plano técnico](../../engineering/desktop-openbot-fork-plano.md)
- [stack-catalog](../../engineering/stack-catalog.md) — CopilotKit, AG-UI