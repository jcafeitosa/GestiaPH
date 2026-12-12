---
status: accepted
locale: es-CO
owner: FDE C
last_updated: 2026-12-12
---

# Plantilla de datos — unidades

Limitada a lo que el import acepta **hoy**
(`apps/api/src/modules/directorio/onboarding.ts`, `POST /v1/onboarding/imports`,
`text/csv`, máx. 5000 filas). Ejemplo: [unidades.csv](unidades.csv).

| Campo | Obligatorio | Regla |
| --- | --- | --- |
| `unit_code` | sí | código de la unidad (ej. `T1-201`), texto ≤200 |
| `unit_type` | sí | `apartamento` · `casa` · `local` · `parqueadero` · `deposito` |
| `floor` | no | piso |
| `area_m2` | no | decimal con máx. 2 decimales, > 0 |

Encabezado desconocido = error 4xx; fila inválida se reporta por fila y
campo. No prometer Excel: hoy es CSV con estos 4 campos.

## Aún manual (no lo importa el CSV)

Copropietarios y su vínculo con la unidad, coeficientes de copropiedad,
contactos (correo/celular/WhatsApp), saldos iniciales de cartera y
parqueaderos asignados. Se cargan y verifican a mano en la implantación
y quedan firmados en el [checklist go-live](../checklist-go-live.md).
Import de Excel + coeficientes/copropietarios es handoff de código
(FDE-05), no una función escondida.
