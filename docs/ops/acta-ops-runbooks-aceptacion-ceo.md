---
title: Acta Ops — aceptación runbooks (beta interna)
status: accepted
locale: es-CO
decision_date: 2026-12-08
gate: G-OPS
---

# Runbooks aceptados para beta / E1 interno

## Alcance

| Documento | Uso |
| --- | --- |
| [runbook-porteria-mqtt.md](runbook-porteria-mqtt.md) | Incidentes MQTT/portería P1 |
| [runbook-sac-l0.md](runbook-sac-l0.md) | SAC plataforma L0 |
| [status-page-publica-gestiaph.md](status-page-publica-gestiaph.md) | Comunicación P0 |
| [playbook-comunicacion-crisis-ph.md](playbook-comunicacion-crisis-ph.md) | Crisis conjunto |

## Decisiones CEO

| # | Decisión |
| --- | --- |
| O1 | Runbooks vigentes para **personal interno y design partners** bajo NDA |
| O2 | SLA comercial **24×7 SAC-L0 P0** NO se promete hasta [acta-ops-sac-l0-roster.md](acta-ops-sac-l0-roster.md) O1–O2 + drill O3 |
| O3 | Drill P0 simulado programado: **2026-02-15** (ack ≤15 min, war room, status page) |
| O4 | Dominio status page: registrar `status.gestiaph.co` (humano DNS) — ver GAP-18 |

## Gate G-OPS

| Estado | Criterio faltante para GA |
| --- | --- |
| `en progreso` | Roster real O1–O2; drill ejecutado; dominio status live |

## Firmas

| Rol | OK | Fecha |
| --- | --- | --- |
| CEO | ✅ | 2026-12-08 |
| CPO (SAC) | ✅ doc | 2026-12-08 |