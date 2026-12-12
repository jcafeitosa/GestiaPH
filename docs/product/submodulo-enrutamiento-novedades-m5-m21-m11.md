---
title: Submódulo — Enrutamiento de novedades y problemas
status: accepted
locale_producto: es-CO
owner: CEO + CPO
last_updated: 2026-12-08
related: M5, M11, M21, M25, M33
---

# Enrutamiento unificado (no es un M# separado)

GestiaPH **no** duplica un “módulo Problemas” genérico. La trazabilidad regulatoria CO usa **PQRS (M5)**; la operación física usa **incidentes (M21)** y **órdenes de trabajo / tablero (M11)**; la convivencia formal usa **M25**.

Este documento es la **fuente de verdad** para taxonomía, pantallas de entrada y reglas de enrutamiento automático.

## Mapa de entrada (UX)

| Actor | Pantalla canónica | Qué radica |
| --- | --- | --- |
| Residente / copropietario | App **«Servicio al residente»** | PQRS tipificado; opción «Novedad seguridad» si conjunto habilita |
| Portería / P-CAM | PWA **Campo** + **Portería** | Bitácora M3, incidente M21, paquetes M4 |
| Administrador PH | **Administración** | PQRS, reservas M7, OT M11, escalado seguridad |
| SAC L2 | M33 (no mezclar contenido con M5 sin política) | Incidencias operativas app/cartera |

## Reglas de enrutamiento (v1)

| Código tipo | Destino primario | Secundario / enlace |
| --- | --- | --- |
| PQRS-PET, QUE, REC, SUG | **M5** PQRS | M32 transparencia si consejo aprueba |
| PQRS-DEN | **M25** expediente convivencia | Copia radicado M5 |
| PQRS-ACC | **M5** | Enlace M3 visitantes / acceso |
| PQRS-PAG | **M5** | M8/M9 cartera |
| PQRS-ASM | **M5** | M10 asambleas |
| PQRS-DAT | **M5** + flujo M34 | Derechos titular 1581 |
| Filtración / ascensor / SST físico | **M11** OT (`source_type: pqrs`) | PQRS origen si residente radicó |
| Intrusiones, pánico, CCTV, ronda | **M21** incidente | Bitácora M3; OT M11 post-cierre |
| Falla plataforma GestiaPH | **M33** SAC-L2 | Nunca copia libre a cola PQRS conjunto |

**Anti-patrón:** crear ticket M5 y M21 duplicados sin `linked_id` — el API E2 expone `routed_to` y `source_pqrs_id` en OT/incidentes.

## Tablero de tareas (M11)

- UI es-CO: **«Tablero de tareas»** (no “taskboard” en copy).
- Kanban estados: *Por hacer · En curso · En revisión · Hecho · Bloqueado*.
- Orígenes: manual, PQRS, OT, checklist portería, MQTT (debounce G-OPS-02).

## Reservas (M7)

- Separado del flujo de problemas; conflicto de slot → mensaje es-CO estándar.
- Blackout por OT preventiva M11 enlaza `area_id`.

## Implementación código (slice E2 dev)

| Recurso | Ruta API |
| --- | --- |
| PQRS con `type_code` | `GET/POST /v1/pqrs` |
| Áreas + reservas | `GET /v1/common-areas`, `GET/POST /v1/reservations` |
| Tablero | `GET /v1/workforce/tasks`, `PATCH /v1/workforce/tasks/:id` |
| Seguridad | `GET/POST /v1/security/incidents` |

Fixtures: `dev-fixtures.ts` hasta Drizzle E1.3+.

## Gates

| Gate | Nota |
| --- | --- |
| **G-LEGAL-PQRS** | Matriz tipos/plazos — [matriz-pqrs-tipos-plazos.md](matriz-pqrs-tipos-plazos.md) |
| **G-OPS** | Runbook M21 pánico + MQTT |
| **G-HW-OEM** | Eventos M12 → OT/incidente sugerido en GA |

## Referencias

- [matriz-pqrs-tipos-plazos.md](matriz-pqrs-tipos-plazos.md)
- [modulo-reservas-zonas-comunes.md](modulo-reservas-zonas-comunes.md)
- [modulo-personal-colaboradores.md](modulo-personal-colaboradores.md)
- [modulo-seguridad-conjunto.md](modulo-seguridad-conjunto.md)
- [wireframes-texto-m21-m26-operacion.md](../archive/2026-12/programa/wireframes-texto-m21-m26-operacion.md) W-S21-8