---
title: Módulo — Reservas zonas comunes (M7)
status: accepted
source_of_truth: main
locale_producto: es-CO
module_id: M7
last_updated: 2026-12-08
references:
  - glossario-es-co.md
  - modulo-comunicaciones.md
---

# Reservas (M7)

Calendario y solicitud de **zonas comunes** (salón social, BBQ, gimnasio, cancha, piscina horario, etc.).

## Entidades

| Entidad | Descripción |
| --- | --- |
| `CommonArea` | Zona reservable con reglas; campo **`max_occupancy`** (aforo físico) obligatorio en zonas con control de capacidad |
| `Reservation` | Bloque tiempo + unidad solicitante; `guest_count` opcional; validar `guest_count` ≤ `max_occupancy` si la zona lo exige |
| `Blackout` | Mantenimiento / evento conjunto |
| `RuleSet` | Límites por unidad y por zona |

## Reglas configurables (defaults COO)

| Regla | Valor sugerido | Parametrizable |
| --- | --- | --- |
| Máx. reservas activas por unidad | 2 | Sí |
| Anticipación mínima | 24 h | Sí |
| Anticipación máxima | 90 días | Sí |
| Duración máx. BBQ/salón | 4 h | Por zona |
| Depósito / multa | Fuera GestiaPH MVP (solo flag manual) | Posterior |

## Estados

```mermaid
stateDiagram-v2
  [*] --> Pendiente: requiere aprobación
  [*] --> Confirmada: auto-aprobada
  Pendiente --> Confirmada: admin aprueba
  Pendiente --> Rechazada
  Confirmada --> Cancelada: residente o admin
  Confirmada --> Completada: fin ventana
  Rechazada --> [*]
  Cancelada --> [*]
  Completada --> [*]
```

Zonas **auto-aprobación** vs **aprobación admin** por `CommonArea.approval_mode`.

## Pantallas

### Residente (PWA)

1. Lista zonas con foto y reglas resumidas.
2. Selector fecha/hora → preview conflictos.
3. Mis reservas — cancelar según política.

### Admin PH

1. Calendario día/semana por zona.
2. Cola «Pendientes aprobar» (widget W-A3).
3. Crear `Blackout` ligado a OT M11 preventivo.

### Portería (lectura)

1. «Reservas hoy» — control aforo y acceso (complemento M3).

### Reserva en nombre de residente

Admin PH o portería autorizada puede crear reserva ligada a `unit_id` de un residente (ej. adulto mayor sin PWA). Campos obligatorios: `created_by_user_id`, motivo es-CO, notificación al titular de la unidad. No sustituye aprobación si la zona lo exige.

## Conflictos

- Detección solapamiento atómica (`coproperty_id`, `area_id`, rango).
- Doble reserva → error es-CO: *«Este horario ya no está disponible»*.
- DB-B: export plantilla reglas al dar alta conjunto.

## Integraciones

| Módulo | Uso |
| --- | --- |
| M6 | Recordatorio 24 h antes; aviso cancelación |
| M11 | Blackout por mantenimiento |
| M8 (futuro) | Cobro uso zona si reglamento lo permite — gate CFO |

## Criterios de acepte

1. Residente reserva BBQ sin conflicto en 3 pasos.
2. Admin ve conflicto imposible vía UI (no silent double-book).
3. Portería consulta reservas del día sin editar cartera.
4. Widget W-A3 alimentado por API reservas mismo día.

## Matriz completude

Estado: **Completo** (2026-12-08); antes **Parcial**.

---

---
title: Módulo — Reservas zonas comunes (M7)
status: accepted
source_of_truth: main
locale_producto: es-CO
module_id: M7
last_updated: 2026-12-08
references:
  - glossario-es-co.md
  - modulo-comunicaciones.md
---

# Reservas (M7)

Calendario y solicitud de **zonas comunes** (salón social, BBQ, gimnasio, cancha, piscina horario, etc.).

## Entidades

| Entidad | Descripción |
| --- | --- |
| `CommonArea` | Zona reservable con reglas |
| `Reservation` | Bloque tiempo + unidad solicitante |
| `Blackout` | Mantenimiento / evento conjunto |
| `RuleSet` | Límites por unidad y por zona |

## Reglas configurables (defaults COO)

| Regla | Valor sugerido | Parametrizable |
| --- | --- | --- |
| Máx. reservas activas por unidad | 2 | Sí |
| Anticipación mínima | 24 h | Sí |
| Anticipación máxima | 90 días | Sí |
| Duración máx. BBQ/salón | 4 h | Por zona |
| Depósito / multa | Fuera GestiaPH MVP (solo flag manual) | Posterior |

## Estados

```mermaid
stateDiagram-v2
  [*] --> Pendiente: requiere aprobación
  [*] --> Confirmada: auto-aprobada
  Pendiente --> Confirmada: admin aprueba
  Pendiente --> Rechazada
  Confirmada --> Cancelada: residente o admin
  Confirmada --> Completada: fin ventana
  Rechazada --> [*]
  Cancelada --> [*]
  Completada --> [*]
```

Zonas **auto-aprobación** vs **aprobación admin** por `CommonArea.approval_mode`.

## Pantallas

### Residente (PWA)

1. Lista zonas con foto y reglas resumidas.
2. Selector fecha/hora → preview conflictos.
3. Mis reservas — cancelar según política.

### Admin PH

1. Calendario día/semana por zona.
2. Cola «Pendientes aprobar» (widget W-A3).
3. Crear `Blackout` ligado a OT M11 preventivo.

### Portería (lectura)

1. «Reservas hoy» — control aforo y acceso (complemento M3).

## Conflictos

- Detección solapamiento atómica (`coproperty_id`, `area_id`, rango).
- Doble reserva → error es-CO: *«Este horario ya no está disponible»*.
- DB-B: export plantilla reglas al dar alta conjunto.

## Integraciones

| Módulo | Uso |
| --- | --- |
| M6 | Recordatorio 24 h antes; aviso cancelación |
| M11 | Blackout por mantenimiento |
| M8 (futuro) | Cobro uso zona si reglamento lo permite — gate CFO |

## Criterios de acepte

1. Residente reserva BBQ sin conflicto en 3 pasos.
2. Admin ve conflicto imposible vía UI (no silent double-book).
3. Portería consulta reservas del día sin editar cartera.
4. Widget W-A3 alimentado por API reservas mismo día.

## Matriz completude

Estado: **Completo** (2026-12-08); antes **Parcial**.