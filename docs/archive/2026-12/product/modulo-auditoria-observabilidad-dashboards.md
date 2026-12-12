---
title: Módulo — Auditoría y observabilidad (todos los dashboards)
status: accepted
locale_producto: es-CO
module_id: M37
department_ids: DPT-19, DPT-20
capa: transversal L0–D
prioridad_demo: P2
profiles: P-PLT, P-ADM, P-COP, P-AUTO, P-CON
related: M14, M34
owner_decision: CEO 2026-12-08
---

# Auditoría de uso + observabilidad operativa por shell

**M37** cubre lo que **M34** no sustituye: M34 = cumplimiento, checklists y **pista de auditoría de negocio** (append-only); **M37** = **telemetría de producto y plataforma** sobre **cada dashboard** (DB-0 … DB-F), APIs y widgets M14, con exploración unificada para admins y soporte.

> UI y mensajes al usuario: **es-CO**. Identificadores de evento en API/logs: **inglés**.

## Alcance por capa

| Capa | Qué se observa | Quién consulta |
| --- | --- | --- |
| **Uso de dashboard** | Vista de shell, widget, export CSV/PDF, cambio filtro, drill-down portfolio→conjunto | L0 soporte auditado; L1 director portfolio; admin conjunto (solo su tenant) |
| **Salud técnica** | Latencia p95/p99 por ruta, error rate, colas (webhooks Wompi, MQTT), jobs conciliación M35 | L0 NOC; CTO |
| **Trazas distribuidas** | `trace_id` correlacionado login → API → DB → integración externa | L0 (mascarado PII) |
| **SLA producto** | SAC M33 first response; uptime portal residente; reproductor M20 | DB-0, DB-A |

## Superficies (un explorador por perfil)

| Shell | Ruta ejemplo | Contenido |
| --- | --- | --- |
| **DB-0** | `/platform/observability` | Global: tenants, integraciones, incidentes abiertos |
| **DB-0** | `/platform/audit/dashboards` | Cross-tenant **solo** sesiones soporte + acciones L0 |
| **DB-A** | `/director/observabilidad` | Portfolio: salud por conjunto, widgets M14 agregados |
| **DB-B** | `/admin/auditoria-uso` | Quién del equipo admin vio cartera, jurídico, finanzas |
| **DB-C** | `/contador/trazabilidad` | Exports NIIF, cierres, conciliación M35 |
| **DB-D** | `/consejo/actividad` | Vistas consejo (sin PII de otros residentes) |

Biblioteca widgets M14 incluye widgets **solo lectura** de semáforo observabilidad (ver [dashboards-personas](../../../archive/2026-12/programa/dashboards-personas.md)).

## Eventos de auditoría de dashboard (producto)

Además del `audit_log` **M34**, M37 registra:

| Evento | Campos clave |
| --- | --- |
| `dashboard.shell_opened` | `shell_id`, `user_id`, `tenant_scope` |
| `dashboard.widget_viewed` | `widget_id`, `dashboard_id`, `duration_ms` |
| `dashboard.export_requested` | formato, filas, `rls_scope` |
| `dashboard.filter_changed` | hash de filtros (no valores PII en log) |
| `dashboard.drill_down` | `from_scope`, `to_coproperty_id` (L1 only) |

**Retención uso:** 24 meses por defecto (config L0). **Retención técnica:** 90 días métricas hot; cold archive según costo.

## Observabilidad técnica (ingenería)

Alineado a [debate CTO](../../../archive/2026-12/programa/debates/debate-cto.md) (onda 2–3):

| Señal | Stack previsto (consultar [stack-catalog](../../../engineering/stack-catalog.md) al codificar) |
| --- | --- |
| Métricas | OpenTelemetry → backend métricas (TBD en ADR) |
| Logs estructurados | JSON; `tenant_id`, `trace_id`, sin PAN/OTP |
| Trazas | OTel spans en API Bun, workers webhooks |
| Alertas | Umbrales: error rate, cola Wompi, MQTT desconectado, DIAN PT down |

**Health dashboard** por conjunto (DB-B): verde/amarillo/rojo según últimas 24 h APIs críticas (pagos, portería, sync Google M38 si activo).

## Relación M34

```mermaid
flowchart LR
  subgraph apps [Aplicación]
    D[Dashboards M14]
    B[Negocio M8-M36]
  end
  subgraph m37 [M37]
    U[Audit uso UI]
    O[Observabilidad técnica]
  end
  subgraph m34 [M34]
    L[audit_log append-only]
  end
  D --> U
  B --> L
  O --> L
  U --> L
```

Eventos sensibles (finanzas, PII export) **siempre** duplican en M34; M37 agrega contexto de **presentación** (qué pantalla).

## Permisos

| Rol | M37 |
| --- | --- |
| `platform_ops` | Observabilidad global, no contenido PII raw |
| `platform_support` | Audit dashboards + impersonación (ya auditada G-PLATFORM-ADMIN) |
| `director_l1` | Portfolio observability |
| `admin_ph` | Auditoría uso equipo conjunto |
| `board_member` | Solo actividad consejo DB-D |
| Residente | **Sin** acceso M37 |

## Gates

| Gate | Criterio |
| --- | --- |
| **G-OBS-DASHBOARD** | Sin prometer SIEM enterprise día 1; retención y mascaramiento PII documentados |
| **G-COMPLIANCE-AUDIT** | M37 alimenta export M34 P6 |
| **G-PLATFORM-ADMIN** | L0 separado; logs impersonación |

## Exclusiones v1

- APM comercial de terceros embebido en UI cliente (solo L0).
- Grabación de sesión de pantalla (cookies de replay) — explícitamente **no** salvo decisión futura con Legal.

## Referencias

- [M34 compliance](modulo-compliance-auditoria-control.md)
- [Dashboard plataforma DB-0](../../../archive/2026-12/programa/dashboard-plataforma-saas.md)
- [Modelo clientes y shells](../../../archive/2026-12/programa/modelo-clientes-dashboards-integrados.md)