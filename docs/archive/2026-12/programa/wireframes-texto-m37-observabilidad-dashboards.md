---
title: Wireframes texto — M37 auditoría y observabilidad
status: accepted
locale_producto: es-CO
module_id: M37
---

# Wireframes texto — observabilidad por shell

## 1. `/platform/observability` (DB-0 — GestiaPH SaaS)

```
+------------------------------------------------------------------+
| Observabilidad plataforma                                         |
+------------------------------------------------------------------+
| Uptime API 30d: 99.92%  | Webhooks Wompi atrasados: 0            |
| Tenants P0 abiertos: 1  | Cola MQTT edge lag p95: 120ms        |
+------------------------------------------------------------------+
| [ Incidentes SAC-L0 ] [ Trazas (mask PII) ] [ Audit L0 sessions ] |
+------------------------------------------------------------------+
| Tenant filter: [___]  Copropiedad: [___]  trace_id: [___]       |
+------------------------------------------------------------------+
```

## 2. `/admin/auditoria-uso` (DB-B — quién vio qué)

```
+------------------------------------------------------------------+
| Auditoría uso equipo administrativo · Últimos 30 días            |
+------------------------------------------------------------------+
| Usuario      | Shell/widget        | Acción        | Fecha       |
| maria@…      | Cartera M8 / W-A3   | export CSV    | 2026-01-10  |
| carlos@…     | Jurídico M22        | abrir exp.    | 2026-01-09  |
+------------------------------------------------------------------+
| Filtros: departamento DPT · módulo M# · solo lectura/escritura    |
+------------------------------------------------------------------+
```

## 3. Widget M14 — semáforo salud conjunto

```
+--------------------------------+
| Salud operativa · Conjunto X  |
| Portería MQTT: [ verde ]      |
| Pagos Wompi 24h: [ verde ]    |
| Conciliación M35: [ ámbar ]   |
| [ Ver detalle M37 ]           |
+--------------------------------+
```

Referencias: [modulo-auditoria-observabilidad-dashboards.md](../../../product/modulo-auditoria-observabilidad-dashboards.md) · ADR OpenTelemetry (gate G-OBS-DASHBOARD en critico-consolidado).