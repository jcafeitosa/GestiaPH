---
title: Diccionario de KPIs y SLAs operativos
status: accepted
locale: es-CO
owner: COO
date: 2026-12-14
refs: "#411, #413"
---

# Diccionario de KPIs y SLAs operativos

Fuente única de definiciones de los KPIs de soporte y operación (#413, MET-2). La
matriz de objetivos vive en [matriz-sla-canonica.md](matriz-sla-canonica.md); este
diccionario define **qué se mide, con qué fórmula, desde qué fuente y quién es el
dueño**. Los KPIs de producto por copropiedad (cartera, acceso, reservas) se definen
en el catálogo M75 (`docs/specs/propostas/M75-catalogo-metricas.md`); aquí solo se
referencian cuando la matriz §4 los usa como meta.

Regla de promesa (matriz §5): ningún valor numérico de este diccionario se publica en
marketing hasta que su fila marque «Medido» y Legal revise el copy.

## 1. Soporte SAC (M33)

| KPI | Definición / fórmula | Fuente | Estado | Dueño | Meta |
| --- | --- | --- | --- | --- | --- |
| FRT (primera respuesta) | `first_responded_at − opened_at` en minutos de cobertura (el reloj se pausa en `pendiente_cliente`); incumplimiento si supera `first_response_due_at` | `sac_ticket` (`first_response_due_at`, `first_responded_at`); política en `sac_sla_policy` (migración 0121). Cálculo: `apps/api/src/modules/operations/sac-policy.ts` | Instrumentado: deadlines y regla de breach con tests (`sac-sla.test.ts`, `sac-policy.test.ts`). Reporte agregado por nivel/severidad: pendiente | COO (impl. CTO/CPO) | Matriz §2 por tier × severidad |
| TTR (resolución) | `resolved_at − opened_at` en minutos de cobertura; incumplimiento si supera `resolution_due_at` (P0 sin deadline: se fija en el postmortem) | `sac_ticket` (`resolution_due_at`, `resolved_at`, `closed_at`); `sac-policy.ts` | Instrumentado igual que FRT. Reporte agregado: pendiente | COO (impl. CTO/CPO) | Matriz §2 por tier × severidad |
| % de incumplimiento SLA | tickets con hito vencido ÷ tickets cerrados del período, por tier × severidad | Derivable de `sac_ticket` (`*_due_at` vs `first_responded_at`/`resolved_at`) con la regla `isBreach` de `sac-policy.ts` | Parcial: regla y campos existen con test; **no hay agregación ni endpoint** que publique el % | COO | A definir tras primera medición (sin base de campo no se fija meta) |
| CSAT | Promedio de `score` 1–5 de `sac_csat_response`; una respuesta por ticket, solo tras `cerrado` (RN-11) | `sac_csat_response` (spec M33); **sin tabla ni endpoint en `apps/api` a 2026-12-14**; regla en `sac-policy.ts` | Parcial: regla `checkCsat` + test (`sac-policy.test.ts`, describe CSAT); persistencia y endpoint pendientes. Exhibición pública: pendiente de dictamen Legal (D-12) | COO/CPO | Opcional en P2/P3; universal al cerrar según M33 RN-11 (a definir) |
| Deflexión de KB | tickets evitados en el widget ÷ visitas a la base KB-0/1/2 | `sac_kb_article` (spec M33); **sin código ni tabla en `apps/api` a 2026-12-14** | No instrumentado | CPO | Sin meta hasta tener medición |

## 2. Activación de clientes (M62)

| KPI | Definición / fórmula | Fuente | Estado | Dueño | Meta |
| --- | --- | --- | --- | --- | --- |
| Activación D0 → `ready` | `platform_onboarding_run.finished_at − started_at` del run que llega a `ready`; el evento `platform.onboarding.ready` marca el fin | `platform_onboarding_run` y pasos `account_linked`, `tenant_created`, `admin_invited`, `units_imported`, `sedes_configured` (`apps/api/src/modules/platform/onboarding.ts`) | Parcial: run, pasos y evento `ready` existen en código; SLA de activación agregado: pendiente (ONB-10) | Plataforma (COO) | Sin meta publicada hasta medir |

## 3. Operación del conjunto (metas de la matriz §4)

| KPI | Definición / fórmula | Fuente | Estado | Dueño | Meta |
| --- | --- | --- | --- | --- | --- |
| Espera de visitante en portería | minutos desde registro de llegada hasta autorización; se reporta p90 | M75 `access.walkin_wait_p90_seconds` (fuente spec-only, emisión E1) | No instrumentado: sin línea base de campo | COO (M3) | ≤ 3 min (meta interna, matriz §4) |
| Paquetes en bodega > 72 h | conteo de paquetes con `received_at` más antiguo que 72 h sin entrega | Tabla `parcel` (M75 `access.parcels_pending_over_72h`, snapshot diario) | Parcial: tabla existe; alerta M4 y medición agregada pendientes | COO (M4) | Entrega ≤ 48 h; alerta > 72 h |
| Asignación de OT de emergencia | minutos desde apertura de la orden de trabajo urgente hasta asignación | Tabla `work_task` (M75 `maintenance.backlog_over_sla`, snapshot diario) | Parcial: tabla existe; M11 sin máquina de estados, sin alerta | COO (M11) | ≤ 2 h (meta interna) |
| Portería sin sync > 30 min | minutos sin sincronización del dispositivo de portería hasta escalar a SAC-L2 | Health del broker/dispositivo (ver [runbook-porteria-mqtt.md](runbook-porteria-mqtt.md)) | Parcial: runbook con disparador definido; medición agregada pendiente | COO/CTO | > 30 min → escalar a L2 (matriz §4) |

## 4. Plataforma comercial e infraestructura

| KPI | Definición / fórmula | Fuente | Estado | Dueño | Meta |
| --- | --- | --- | --- | --- | --- |
| MRR | Σ ingreso recurrente mensual por suscripciones activas de administradoras/conjuntos, por país y plan | `GET /v1/platform/finance/mrr?period=YYYY-MM` (`apps/api/src/modules/platform/billing.ts`) | Instrumentado: backend real con tests de billing. Único widget W-P0..P8 con backend a la fecha de la revisión COO (MET-5) | Plataforma/CFO | Según plan comercial vigente |
| Disponibilidad y latencia API (RED) | tasa de respuestas 5xx y p95 de latencia por ruta (métricas RED) | Endpoint `/metrics` ([observabilidade-api.md](observabilidade-api.md)) | Parcial: métricas RED expuestas; SLO medido y alertas pendientes (revisión SRE) | CTO/SRE | NFR-AVAIL 99,5 % y p95 < 800 ms **sin medir**: no publicar hasta instrumentar el SLO |
| Pagos Wompi fallidos | pagos rechazados ÷ intentos (y webhooks con checksum inválido) | `wompi_webhook_events` (M75 `payments.failure_rate_bps`) | Parcial: eventos de webhook registrados; tasa agregada pendiente | COO/CPO (M9) | Operación: 0 aprobados sin reflejar fuera del runbook de pago no reflejado |

## 5. Cómo se mantiene este diccionario

- Cambiar una definición crea una fila nueva o una nota con fecha; no se reescribe el
  histórico en silencio (misma convención que M75).
- Fila nueva exige: fórmula, fuente verificable en el repo y dueño. «Pendiente» es un
  estado válido y honesto; inventar una fuente no.
- La columna Estado pasa a «Medido» solo con reporte real en producción; recién ahí
  la matriz §5 habilita cualquier publicación del número.

## Referencias

- [Matriz de SLA canónica](matriz-sla-canonica.md) (objetivos y condiciones de promesa)
- [Runbook SAC-L0](runbook-sac-l0.md) (escala P0–P3 y roster)
- M75 Catálogo de métricas (`docs/specs/propostas/M75-catalogo-metricas.md`)
- Spec M33 SAC (`docs/specs/modulos/M33-sac.md`)
