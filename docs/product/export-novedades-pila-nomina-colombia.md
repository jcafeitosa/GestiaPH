---
title: Export novedades y límites PILA/nómina (Colombia)
status: draft
gap: GAP-10
locale_producto: es-CO
modules: M11, M39, DPT-05
gates: G-RH-PAYROLL-EXPORT, G-RH-LABORAL
---

# GAP-10 — Export a software de nómina (sin liquidar PILA)

Define qué exporta GestiaPH hacia **Helisa, Siigo, Buk** u otros liquidadores colombianos sin ser **operador PILA** ni sustituto de asesoría laboral (**debate-chro** R5/R6, **ADR-007**).

**Paridad mercado:** Buk/GeoVictoria nómina nativa; PH suites (iHabitar Staff) operación RH. GestiaPH: **M39 + M11** → archivo estructurado + trazabilidad M34.

## Límite explícito

| GestiaPH hace | GestiaPH no hace |
| --- | --- |
| Marcaciones, turnos, novedades (horas extra, incapacidades ref.) | Liquidación nómina final |
| Export CSV/JSON/API según mapping acordado | Presentación PILA ante operador |
| Hash y auditoría del export | Certificar IBC correcto ante MinTrabajo |
| Alertas de inconsistencia (turno sin cierre) | Retención en fuente nómina |

Copy UI obligatorio: «Exporte para su software de nómina o asesor contable» ([disclaimers-m39-asistencia-laboral-ui.md](disclaimers-m39-asistencia-laboral-ui.md)).

## Campos export v1 (novedades)

| Campo | Origen | Notas |
| --- | --- | --- |
| `employee_document` | M11 | CC/NIT empleador conjunto |
| `period` | calendario CO | YYYY-MM |
| `novelty_code` | catálogo configurable | Mapeo a partner |
| `quantity` | horas / días | M39 TimeEntry |
| `unit_id` / `cost_center` | conjunto | Opcional PUC M13 |
| `evidence_url` | M34 | Enlace minuta si disputa |
| `export_batch_id` | UUID | Idempotencia |

## Formatos

| Formato | Uso |
| --- | --- |
| **CSV estándar GestiaPH** | Default; plantilla descargable |
| **Buk API** | Fase P3 partner — sin rebrand Buk |
| **Siigo / Helisa** | Mapping documentado por implementación |

Sin formato único DIAN/PILA en v1 — depende liquidador externo.

## Flujo mensual

```mermaid
flowchart TD
  A[Cierre período M39] --> B[Revisión P-ADM RH]
  B --> C{¿Incidencias?}
  C -->|Sí| D[Corregir marcaciones]
  D --> B
  C -->|No| E[Generar export]
  E --> F[Descargar / API partner]
  F --> G[Log M34 payroll_export_created]
```

## Roles

| Rol | Acción |
| --- | --- |
| P-ADM / P-COP RH | Aprueba export |
| Contador (DPT-04) | Recibe archivo; import en nómina |
| Colaborador | Ve sus horas; no export |

## Integración M39 hardware

Reloj ZKTeco/Hikvision/Dahua → **M39** normaliza eventos → novedades en export. No enviar template biométrico en CSV (solo ID interno).

## Gate **G-RH-PAYROLL-EXPORT**

| Criterio doc | Estado |
| --- | --- |
| Catálogo `novelty_code` es-CO | Este doc + M39 |
| Plantilla CSV publicada | [templates/export-novedades-nomina-gestiaph-v1.csv](templates/export-novedades-nomina-gestiaph-v1.csv) |
| Checklist Legal copy | disclaimers M39 |
| Piloto import Buk/Siigo | Humano post gate 4 |

## Roadmap integración (sin compromiso GA)

| Fase | Entregable |
| --- | --- |
| P2 | CSV + log M34 |
| P3 | Webhook «export listo» a URL admin |
| P4 | Conector certificado Buk (si partnership) |

## Referencias

- [departamento-rh-recursos-humanos.md](departamento-rh-recursos-humanos.md)
- [modulo-control-asistencia-ponto-colombia.md](modulo-control-asistencia-ponto-colombia.md)
- [benchmark-asistencia-geovictoria-buk.md](benchmark-asistencia-geovictoria-buk.md)
- [C-091 cobertura](cobertura-100-concorrentes.md)