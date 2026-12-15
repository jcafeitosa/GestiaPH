---
title: Acta Ops — Roster SAC-L0 P0 (24×7)
status: in_progress
locale: es-CO
gate: G-SAC-TIER
backlog: R33
parent: runbook-sac-l0.md
disclaimer: Los nombres y móviles reales no se publican en el repositorio. La fuente de verdad es el roster operativo (herramienta de pager) más el PDF firmado archivado con hash en M34. Sin acta vigente → SAC-L0 P0 degradado a P1 (runbook).
---

# Acta — designación on-call SAC nivel L0

| Metadato | Valor |
| --- | --- |
| Versión acta | `ROSTER-SAC-L0-v2` |
| Vigencia desde | 2026-02-01 (objetivo GA SAC) |
| Vigencia hasta | 2026-02-28 (+ renovación quincenal) |
| Aprobó (Ops) | Pendiente firma humana |
| Aprobó (CPO) | Pendiente firma humana |
| Conocimiento CTO | Sí (CEO 2026-12-08) |
| Plan CEO | [acta-ops-runbooks-aceptacion-ceo.md](acta-ops-runbooks-aceptacion-ceo.md); drill 2026-02-15 |

## 1. Alcance

Cobertura **P0** definida en [runbook-sac-l0.md](runbook-sac-l0.md): caída plataforma, webhooks masivos, fuga datos sospechada.

## 2. Roster semanal — dónde vive y cómo se verifica

Esta acta **no repite nombres ni móviles**. Los datos personales del titular de turno (nombre, móvil E.164, correo personal) quedan en el roster operativo y en el PDF firmado, no en un repositorio de código: es el mismo criterio de minimización de la Ley 1581 que el resto de la plataforma. El repositorio guarda los roles, los buzones corporativos y el procedimiento comprobable.

| Rol | Responsabilidad | Buzón corporativo | Verificación |
| --- | --- | --- | --- |
| Pager primario L0 | Ack ≤ 15 min; abre el ticket `INC-SAC-L0-YYYYMMDD-NN` | oncall-sac-l0-primary@gestiaph.co | Turno asignado en la herramienta de pager + prueba de página mensual |
| Pager secundario L0 | Asume si el primario no hace ack; ack ≤ 15 min | oncall-sac-l0-secondary@gestiaph.co | Turno de backup en la herramienta + escalamiento probado |
| Eng lead (delegado CTO) | Rollback, mitigación técnica, postmortem | eng-oncall@gestiaph.co | Escalamiento desde el pager probado en el drill |
| Ops incidentes | Status page, banner, plantilla P0 a clientes | ops-incidents@gestiaph.co | Acceso a la status page (GAP-18) verificado en el drill |
| Break-glass reviewer | Aprueba la sesión `support_break_glass` (M34) | security-review@gestiaph.co | Aprobación registrada en el evento de auditoría de la sesión |

### 2.1 Fuente de verdad y evidencia

1. El roster de la semana se publica en la herramienta de pager (**PagerDuty o equivalente**) el viernes 17:00 COT para la semana siguiente.
2. Del roster se genera un **PDF** con los titulares del turno; el PDF se firma (Ops + CPO) y se archiva en `ops/rosters/` interno.
3. Al publicar, se registra el evento de auditoría **M34** `oncall_roster_published` con el **hash del PDF**. El hash es la prueba de que el PDF archivado es el que se publicó.
4. Acceso al PDF y al roster: solo staff L0 con rol `platform_ops`. Nunca por correo masivo ni en el repositorio.

### 2.2 Rotación y handoff

- Semanas impares: titular primario `oncall-sac-l0-primary@`; semanas pares: el primario es el buzón secundario y viceversa. Turno en hora COT.
- Handoff viernes: tickets SAC-L0 **P0/P1** abiertos + incidentes sin cerrar + cualquier break-glass en curso.
- Festivos Colombia: misma cobertura P0; no se reduce el SLA.

## 3. Compromisos del titular

1. Ack ticket P0 ≤ **15 min**.
2. Escalación a backup ≤ **10 min** sin ack.
3. Handoff viernes 17:00 COT documentado en ticket.
4. No compartir credenciales break-glass; usar flujo M34.

## 4. Publicación

- PDF almacenado: `ops/rosters/` interno + evento `oncall_roster_published` en audit log.
- Enlace desde DB-0 solo staff L0 rol `platform_ops`.

## 5. Procedimiento mínimo verificable (mientras O1 esté abierto)

Mientras no haya acta firmada con titulares reales, el P0 opera en modo degradado y así se demuestra:

| # | Paso | Evidencia exigida |
| --- | --- | --- |
| V1 | El buzón primario y el secundario responden (`oncall-sac-l0-primary@`, `oncall-sac-l0-secondary@`) | Correo de prueba con ID de ticket |
| V2 | El escalamiento primario → secundario → eng lead funciona | Captura del escalamiento en el pager o correo de reenvío |
| V3 | El canal `#incidentes-sac-l0` existe y admite la plantilla P0 | Mensaje de prueba con la plantilla |
| V4 | El aprobador break-glass responde en horario P0 | Evento `support_session.started` con aprobador registrado |
| V5 | Sin acta vigente, el P0 se trata como P1 | Ticket P0 de prueba con la clasificación degradada documentada |

Si V1–V5 no se pueden demostrar, el roster no está operativo y se declara **NO-GO** de SAC-L0 en GA comercial (G-SAC-TIER, sin waiver CEO).

### 5.1 Drill P0 planeado (no ejecutado)

El drill está **planeado** para **2026-02-15** (acta Ops). No hay acta de ejecución todavía: no se marca como hecho. Guion mínimo del drill:

1. Simular fuga de datos sospechada en un conjunto de prueba.
2. Verificar ack ≤ 15 min del primario y escalamiento ≤ 10 min al secundario.
3. Abrir una sesión de soporte y pedir la aprobación break-glass; comprobar el evento M34.
4. Escribir el postmortem con tiempos reales y acciones.

## 6. Checklist cierre G-SAC-TIER (R33)

| # | Ítem | Estado |
| --- | --- | --- |
| O1 | Roster operativo con nombres y teléfonos reales en la herramienta de pager (no en el repo) | ⬜ — due **2026-01-25** |
| O2 | Firma Ops + CPO en PDF | ⬜ — post O1 |
| O3 | Drill P0 simulado | 📅 **2026-02-15** planeado (sin acta de ejecución) |
| O4 | Legal revisa copy SLA comercial vs runbook | ⬜ — con dictamen CO |
| O5 | Procedimiento mínimo V1–V5 demostrado | ⬜ — mismo due que O1 |

## Referencias

- [critico-consolidado.md](../archive/2026-12/programa/critico-consolidado.md) **G-SAC-TIER**
- [modulo-atencion-sac-multinivel.md](../product/modulo-atencion-sac-multinivel.md)
