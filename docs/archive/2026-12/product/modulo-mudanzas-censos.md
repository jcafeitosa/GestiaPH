---
title: Módulo — Mudanzas, traslados y censos (mascotas, vehículos)
status: draft
locale_producto: es-CO
module_id: M18
mercado: Colombia
canonical_path: docs/product/modulo-mudanzas-censos.md
last_updated: 2026-12-08
---

# M18 — Autorización de mudanza y censos del conjunto

Paridad **U37–U38** / **C-056**, **C-057**. Opera en conjunto con **M3** portería, **M7** parqueadero visitante/ext y **M1** directorio unidades.

## Alcance

| Flujo | Descripción |
| --- | --- |
| **Mudanza entrada** | Residente solicita fecha/horario; admin aprueba; portería recibe QR |
| **Mudanza salida** | Idem + checklist paz y salvo cartera **M8** si política |
| **Censo mascotas** | Raza (opcional), vacunas ref., unidad — reglamento convivencia **M25** |
| **Censo vehículos** | Placa, tipo, parqueadero asignado **M7** |
| **Censo ocupación** | Actualización arrendatarios vs propietarios (enlace M1) |

## Personas

| Persona | Acción |
| --- | --- |
| Residente | Solicitud App Residente |
| Administrador PH | Aprobar/rechazar, cupos día |
| Portería | Validar QR, registrar ingreso mudanza |
| Consejo | Solo lectura política cupos |

## Reglas configurables

| Política | Ejemplo |
| --- | --- |
| `max_moves_per_day` | 2 mudanzas / día |
| `blackout_dates` | Fines de semana asamblea |
| `deposit_required` | Depósito daños — registro manual, no pago en GestiaPH v1 |
| `pet_max_per_unit` | Según reglamento |
| `require_paz_y_salvo_move_out` | Bloquea salida si mora M8 |

## Flujo mudanza

```mermaid
stateDiagram-v2
  [*] --> requested
  requested --> approved: admin
  requested --> rejected: admin
  approved --> scheduled: fecha confirmada
  scheduled --> in_progress: portería scan QR
  in_progress --> completed
  rejected --> [*]
```

Evento **M3**: visitante tipo `moving_truck` con ventana horaria.

## Censos periódicos

- Campaña anual «actualice su vehículo/mascota» vía **M6**.
- Residente edita; admin aprueba cambios materiales (nueva placa, segundo perro).

## Datos sensibles

- No exigir raza discriminante en UI; campos opcionales.
- Fotos mascota: política conjunto; retención M34.

## Integraciones

| Módulo | Uso |
| --- | --- |
| M1 | `unit_id`, coeficiente |
| M3 | QR ingreso camión |
| M8 | Morosidad mudanza salida |
| M25 | Comparendo mascota ruidosa — enlace expediente |
| M16 | Adjuntar autorización PDF firmada M36 opcional |

## KPI (M14)

| ID | Métrica |
| --- | --- |
| KPI-MV-B01 | % mudanzas completadas sin incidente portería |

## Fases

| Fase | Entregable |
| --- | --- |
| P1 | Solicitud + aprobación + QR M3 |
| P2 | Censos vehículo/mascota |
| P3 | Integración paz y salvo automático M8 |

## Gates

**G-LEGAL-OPS** — política convivencia mascotas no sustituye abogado.

## Referencias

- [Convivencia M25](modulo-convivencia-sanciones.md)
- [Reservas M7](modulo-reservas-zonas-comunes.md)