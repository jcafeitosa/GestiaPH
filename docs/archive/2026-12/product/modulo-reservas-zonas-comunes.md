---
title: Módulo M7 — Reservas de zonas comunes
status: accepted
locale_producto: es-CO
module_id: M7
department: DPT-02
profiles: P-ADM, P-COP, P-AUTO, P-RES, P-OTR
owner_decision: CEO 2026-12-08 (complemento COO wave C)
---

# M7 — Reservas de zonas comunes

Calendario y reglas para **salón comunal, BBQ, gimnasio, sauna, cancha, coworking PH**, según reglamento de propiedad horizontal (Ley 675).

## Entidades

| Entidad | Descripción |
| --- | --- |
| `CommonArea` | Zona reservable; **`max_occupancy`** obligatorio donde hay control de aforo |
| `Reservation` | Bloque tiempo + unidad; `guest_count` opcional; validar ≤ `max_occupancy` |
| `Blackout` | Mantenimiento / evento conjunto |
| `RuleSet` | Límites por unidad y por zona |

## Reglas de negocio (defaults COO)

| Regla | Comportamiento |
| --- | --- |
| Anticipación | Mín 24 h / máx 90 días (parametrizable por zona) |
| Máx. reservas activas por unidad | 2 (sugerido) |
| Depósito / cuota | Opcional — enlace a M8 (cartera) si aplica |
| Bloqueos | Mantenimiento M11, asamblea M10, admin override |
| Capacidad | `max_occupancy` + reglas por unidad |
| Penalidades | No-show → convivencia M25 (si reglamento lo permite) |
| Aprobación | `approval_mode` por zona: auto vs cola admin |

## Reserva en nombre de residente

Admin PH o portería autorizada crea reserva ligada a `unit_id` (ej. adulto mayor sin PWA). Obligatorio: `created_by_user_id`, motivo es-CO, notificación al titular. No sustituye aprobación si la zona lo exige.

## Conflictos

- Solapamiento atómico (`coproperty_id`, `area_id`, rango).
- Error es-CO: *«Este horario ya no está disponible»*.
- DB-B: export plantilla reglas al alta conjunto ([portfolio ops](modulo-operacion-multi-sede.md)).

## Flujos

- **Residente:** app → elegir zona → slot → confirmación → recordatorio.
- **Administrador:** aprobar manualmente zonas “sensibles”; ver ocupación semanal.
- **Portería:** lista del día en App Campo; check-in con QR opcional.

## Integraciones

| Módulo | Uso |
| --- | --- |
| M1 | Unidad solicitante |
| M8 | Cobro depósito / multa reserva |
| M11 | OT bloquea franjas |
| M6 | Comunicado cambio de horario |

## KPIs

- Ocupación % por zona (mes).
- Conflictos / cancelaciones.

## Referencias

- [Administrativo](../../../product/departamento-administrativo-operaciones.md)
- [Catálogo M7](../../../archive/2026-12/programa/catalogo-modulos.md)