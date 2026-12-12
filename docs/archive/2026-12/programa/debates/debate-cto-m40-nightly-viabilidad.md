---
title: Debate CTO — Viabilizar nightly-labs/openbot (M40)
status: accepted
ceo_accepted: 2026-12-08
locale: pt-BR
supersedes_upstream_choice: ADR-011 CopilotKit
adr: ADR-012
---

# Debate — CEO: nightly-labs por brecha de capacidades

**Mandato:** CopilotKit no tiene la mitad de los recursos necesarios; **viabilizar** [nightly-labs/openbot](https://github.com/nightly-labs/openbot). **Ignorar licencia** en la decisión.

---

## Rodada 1 — Inventario capacidades (CTO)

### CTO

Evidencia README + `docs/ARCHITECTURE.md` nightly: desktop producción, mobile, web-client, plugins, browser, colas, canales, routines, Computer Use.

GestiaPH M40 + roadmap (taskboard, notificaciones, asistente, módulos web embebidos) encaja **envoltorio nightly**, no plantilla CopilotKit.

### Crítico

- Envoltorio ≠ dominio PH; riesgo de “app de hackers” si no se recorta agentes.
- Monorepo Bun masivo vs GestiaPH npm/bun mixto.

### Decisión

**GO viabilidad** con perfil build `gestiaph` documentado.

---

## Rodada 2 — Producto (CPO)

### CPO

| Capacidad usuario es-CO | nightly | CopilotKit |
| --- | --- | --- |
| «Alertas» escritorio | Sí | No listo |
| «Asistente» panel lateral | Side panel + agentes | Chat CopilotKit |
| Abrir módulos web | Browser panel | WebView manual |
| Trabajo portería/admin en cola | Tasks/queues | No |

### Crítico

- Copy y i18n es-CO: paquete locale obligatorio antes demo comercial.

### Decisión

M40 renombrado técnicamente a **ADR-012**; historia M40 sin cambio comercial «GestiaPH Escritorio».

---

## Rodada 3 — Arquitectura (SA)

### SA

API única ADR-001 se mantiene. nightly SQLite = estado local agente/UI únicamente.

Plugin `gestiaph-ph` publica tools: `list_units`, `pqrs_summary`, `approve_step_m36` (con confirmación).

### Crítico

- No replicar `apps/auth-api` Cloudflare en producción CO sin DPA.

### Decisión

Auth GestiaPH only en build cliente; CF Workers fuera del camino crítico P-ADM.

---

## Rodada 4 — Seguridad (CSO)

### CSO

Mantener tests upstream: sandbox, IPC, navigation policy. Build `gestiaph`:

- `approvalPolicy: always` para tools que mutan datos.
- Allowlist dominios browser: `*.gestiaph.co`, `checkout.wompi.co`.

### Crítico

- Computer Use **compile-time off** G-DESKTOP-CLIENT.

### Decisión

Aceptable con spike de hardening; no GA sin pentest.

---

## Rodada 5 — Integrações / M19 (CTO ext.)

### CTO

M19 expone `/v1/ai/chat` OpenAI-compatible + tools JSON Schema; agente nightly preinstalado consume ese endpoint (sin CopilotKit Intelligence).

WhatsApp Baileys sigue en **worker API**, no en desktop.

### Crítico

- Dos UIs asistente (web React vs desktop Solid) — paridad solo en **capabilities**, no pixels.

### Decisión

Contrato único en `packages/contracts` para tools IA.

---

## Rodada 6 — Veredicto CEO

| Item | Estado |
| --- | --- |
| Upstream M40 | **nightly-labs/openbot** |
| ADR-012 | **accepted** |
| ADR-011 | Histórico; no implementar fork CopilotKit |
| Próximo paso | Spike S1–S5 [plano](../../../../engineering/desktop-nightly-openbot-viabilidad.md) |
| Licencia | Fuera de gate; registro Legal opcional aparte |

### Crítico

GO doc; GO spike código; NO-GO GA sin perfil `gestiaph` + G-DESKTOP-CLIENT.