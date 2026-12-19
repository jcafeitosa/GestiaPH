---
status: accepted
locale: es-CO
owner: FDE C
last_updated: 2026-12-18
---

# Plantilla de datos — unidades

Limitada a lo que el import acepta **hoy**
(`apps/api/src/modules/directorio/onboarding.ts`, `POST /v1/onboarding/imports`,
CSV o Excel `.xlsx`, máx. 5000 filas y 1 MiB; en Excel se lee la primera hoja).
Ejemplo: [unidades.csv](unidades.csv).

| Campo | Obligatorio | Regla |
| --- | --- | --- |
| `unit_code` | sí | código de la unidad (ej. `T1-201`), texto ≤200 |
| `unit_type` | sí | `apartamento` · `casa` · `local` · `parqueadero` · `deposito` |
| `floor` | no | piso |
| `area_m2` | no | decimal con máx. 2 decimales, > 0 |
| `coefficient` | no | decimal con máx. 6 decimales, > 0; si una fila lo trae, todas deben traerlo y sumar 100 |
| `owner_document_type`, `owner_document`, `owner_name` | no | copropietario; los tres van juntos. Tipos: `CC` · `CE` · `NIT` · `PA` · `TI` · `PPT` |
| `owner_email`, `owner_phone` | no | contacto del copropietario |
| `resident_document_type`, `resident_document`, `resident_name`, `resident_email`, `resident_phone` | no | residente, mismas reglas |

Encabezado desconocido = error 4xx. Todo o nada: si una fila tiene error no se
importa ninguna, y el reporte lista cada error por fila y campo.

## Aún manual (no lo importa el archivo)

Publicación de los coeficientes (el import solo deja un borrador), cambio del
copropietario de una unidad que ya tiene uno, saldos iniciales de cartera y
parqueaderos asignados. Se cargan y verifican a mano en la implantación
y quedan firmados en el [checklist go-live](../checklist-go-live.md).
