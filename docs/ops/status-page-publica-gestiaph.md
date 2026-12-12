---
title: Status page pública — incidentes y mantenimientos (GAP-18)
status: draft
locale: es-CO
gate: G-OPS
backlog: GAP-18
owner: Ops + CTO
---

# Status page — `status.gestiaph.co` (roadmap)

Comunicación **externa** de disponibilidad GestiaPH. Complementa **SAC-L0** ([runbook-sac-l0.md](runbook-sac-l0.md)) y banner interno **DB-0** / **DB-A** para clientes afectados.

**Paridad mercado:** SaaS B2B esperan página de estado (Práctica internacional; competidores PH rara vez publican — **diferenciador confianza L1**).

## Componentes

| Componente | Descripción |
| --- | --- |
| **Página pública** | Histórico incidentes 90 días, mantenimientos programados |
| **RSS/Atom** | Suscripción técnica (opcional v2) |
| **API JSON** | `GET /api/v1/status/summary` para widgets DB-0 |
| **Banner cliente** | Inyectar en Web L1/L2 cuando `incident.severity >= major` |

## Servicios monitorizados (v1)

| Servicio | Impacto cliente |
| --- | --- |
| API principal | Todo |
| Web portal | Admin / director |
| Apps móviles | Residente / campo |
| Webhooks Wompi ingress | Pagos cartera |
| MQTT broker compartido | Portería / IoT |
| Jobs batch | Reportes, conciliación |

**No listar:** tenants individuales, NIT, ni copropiedad salvo incidente aislado acordado con L1.

## Severidades públicas

| Nivel | Criterio | Ejemplo |
| --- | --- | --- |
| **Operational** | Sin incidente activo | Verde |
| **Degraded** | Funcionalidad parcial | Lentitud API |
| **Partial outage** | Módulo mayor caído | MQTT regional |
| **Major outage** | API o login masivo | Caída total |
| **Maintenance** | Ventana programada | Deploy E1 |

## Proceso incidente P0/P1

1. On-call abre incidente interno `INC-SAC-L0-*` (≤15 min ack).
2. Ops publica borrador status (**es-CO**) en **≤30 min** desde confirmación técnica.
3. Actualización cada **60 min** hasta resolución o degradación a P2.
4. Postmortem interno **M34** `incident_postmortem`; resumen público sin PII en **72 h**.

## Plantilla publicación (es-CO)

**Título:** `Interrupción del servicio — [componente]`

**Cuerpo:**

> Estamos investigando un problema que afecta [API / pagos / portería]. Los equipos técnicos están trabajando en la solución. Actualización: [hora COT]. Para soporte de su organización: portal de ayuda o ticket SAC-L0.

**Resolución:**

> El incidente quedó resuelto a las [hora]. Duración aproximada [X] min. Disculpas por las molestias.

## DB-0 widget **W-P9** (propuesto)

| Campo | Fuente |
| --- | --- |
| Estado global | status summary API |
| Incidentes abiertos | count |
| CTA | «Gestionar comunicación» → Ops |

Ver [dashboard-plataforma-saas.md](../archive/2026-12/programa/dashboard-plataforma-saas.md).

## Seguridad

- Sin stack traces ni regiones internas en texto público.
- DDoS: mensaje genérico «medidas de protección activas».

## Fases

| Fase | Entregable |
| --- | --- |
| Doc | Este archivo + runbook SAC |
| P0 manual | Página estática + edit manual Ops |
| P1 | Automatizar desde health checks + API |
| P2 | Suscripción email L1 administradores |

## Gate **G-OPS**

Cierre doc: runbook + plantillas + responsable Ops. Cierre GA: dominio activo + drill trimestral registrado M34.

## Referencias

- [runbook-sac-l0.md](runbook-sac-l0.md)
- [modulo-atencion-sac-multinivel.md](../product/modulo-atencion-sac-multinivel.md)