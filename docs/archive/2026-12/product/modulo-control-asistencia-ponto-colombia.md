---
title: Módulo — Control de asistencia y marcación (Colombia)
status: draft
locale_producto: es-CO
module_id: M39
mercado: Colombia
canonical_path: docs/product/modulo-control-asistencia-ponto-colombia.md
last_updated: 2026-12-08
references:
  - benchmark-asistencia-geovictoria-buk.md
  - departamento-rh-recursos-humanos.md
  - modulo-personal-colaboradores.md
  - ../architecture/adr/ADR-007-colombian-labor-time-engine.md
---

# M39 — Control de asistencia, reloj checador y cumplimiento laboral (Colombia)

> **Benchmark:** [GeoVictoria CO](https://www.geovictoria.com/es-co/) y [Buk CO](https://www.buk.co/) — matriz **B-01…B-35** en [benchmark-asistencia-geovictoria-buk.md](../../../product/benchmark-asistencia-geovictoria-buk.md).  
> **RH operativo base:** [M11 / personal](modulo-personal-colaboradores.md) · [DPT-05](../../../product/departamento-rh-recursos-humanos.md).  
> **Hardware:** [M12](../../../engineering/integracion-hardware-acceso.md) + [reloj biométrico](../../../engineering/integracion-reloj-biometrico-asistencia.md).

Motor de **marcación**, **turnos**, **excepciones**, **novedades** y **export** alineado al **CST**, **Ley 2101 de 2021** y trazabilidad ante **Ministerio del Trabajo** / **UGPP** (como evidencia operativa, no dictamen legal).

**No sustituye** software de nómina ni operación PILA (**G-RH-LABORAL**, **G-RH-PAYROLL-EXPORT**).

## Paridad PH Colombia — «reloj» en landing (GAP-C03 / GAP-C11)

| Fuente | Qué prometen | GestiaPH | Notas |
| --- | --- | --- | --- |
| **Portea** (landing 2026-12-08) | Reloj / control horario junto a portería y suite | **M39** + **M11** + minuta **M3** | Copy **L**; profundidad **PROF** hasta demo eje **R** |
| **SmartPH** | Operación integrada; RH no central en landing | M39 cuando conjunto tiene planta | Comparar fiscal en demo, no reloj |
| **GeoVictoria / Buk** | Horizontales nómina + marcación enterprise | [benchmark B-01…B-35](../../../product/benchmark-asistencia-geovictoria-buk.md) | Moat PH: RLS por copropiedad + portería + ZKTeco ADR-007 |
| **Mi Conjunto / iHabitar** | Portería, rondas, a veces tercero RH | M39 opcional por conjunto | No obligan integración biométrica v1 |

**Battlecard:** [Portea — reloj](../../../product/battlecards-competencia-es-co.md#portea). **Mensaje es-CO:** «Marcación y turnos del personal del conjunto en la misma plataforma que portería y cartera — con export a su nómina externa, sin liquidar PILA dentro de GestiaPH.»

## Alcance y límites

| Dentro M39 | Fuera (explícito) |
| --- | --- |
| Reloj checador físico (ZKTeco, Hikvision, Dahua best effort) | Liquidación salarial y PILA |
| QR portería, app Campo, ajustes supervisados | IVR / marcación telefónica v1 |
| Planificación turnos 24×7 (vigilancia, aseo) | Evaluación de desempeño (M11 P3) |
| Motor novedades CST + Ley 2101 ([ADR-007](../../../architecture/adr/ADR-007-colombian-labor-time-engine.md)) | Asesoría laboral |
| Libro de asistencia exportable + auditoría M34 | Biometría facial staff GA sin **G-DPA-BIO-STAFF** |
| Pre-aprobación horas extra (M36) | Geolocalización continua (solo puntual **G-DPA-GEO**) |

## Personas

| Persona | Superficie | Necesidad |
| --- | --- | --- |
| **Administrador PH (L2)** | `/admin/asistencia` | Políticas, relojes, excepciones, cierre periodo |
| **Supervisor / jefe área** | DB-B + app | Aprobar huecos, HE, ausencias |
| **Colaborador (P-CAM)** | App Campo | Marcación, ver turno, solicitar permiso |
| **Director administradora (L1)** | `/director/asistencia` | Portfolio multi-conjunto, costo hora |
| **Contador / nómina externo** | Export read-only | Novedades por `employer_nit` |
| **Auditor / consejo** | Reportes agregados | Asistencia sin PII sensible innecesaria |

## Modalidades de marcación

Prioridad de despliegue en conjuntos PH típicos:

```mermaid
flowchart LR
  subgraph P1[P1 MVP]
    QR[QR kiosco portería]
    APP[App Campo botón]
  end
  subgraph P2[P2]
    ZK[Reloj ZKTeco / Hikvision]
  end
  subgraph P3[P3 opcional]
    GEO[Móvil geocerca]
    FACE[Facial staff]
  end
  QR --> ING[Ingesta TimeEntry]
  APP --> ING
  ZK --> ING
  GEO --> ING
  FACE --> ING
  ING --> ENG[Motor M39]
```

| Modalidad | `source` | es-CO UI | Gate |
| --- | --- | --- | --- |
| **QR en portería** | `qr_kiosk` | «Escanear QR de marcación» | — |
| **App Campo (sin GPS)** | `mobile_manual` | «Registrar entrada» | Turno activo |
| **App con geocerca** | `mobile_gps` | «Marcación en el conjunto» | **G-DPA-GEO** |
| **Reloj huella / tarjeta** | `biometric_device` | «Reloj checador» | **G-HW-OEM** + enrolamiento |
| **Reloj facial** | `biometric_face` | «Reconocimiento facial» | **G-DPA-BIO-STAFF** |
| **Ajuste supervisor** | `manual_adjustment` | «Corrección de marcación» | Auditoría + M36 opcional |

### Reglas de negocio marcación

1. Secuencia válida: `clock_in` → (`break_*` opcional) → `clock_out`. Duplicados rechazados salvo excepción aprobada.
2. **Turno activo:** marcación app vinculada a `StaffShift` publicado (tolerancia configurable, ej. 30 min antes).
3. **Multi-empleador:** `employer_nit` deriva de `employment_type` (directo conjunto vs administradora).
4. **Proveedor (vendor):** marcación opcional según contrato; no exporta nómina GestiaPH del conjunto si `employment: vendor`.

## Planificación de turnos

Extiende **StaffShift** (M11) con plantillas M39:

| Concepto | Descripción |
| --- | --- |
| **Plantilla semanal** | Rotación vigilancia (día/noche), aseo, mantenimiento |
| **Turno partido** | Dos bloques en un día con pausa legal registrada |
| **Festivos** | Calendario nacional CO + excepciones conjunto (ej. evento asamblea) |
| **Cobertura mínima** | Alerta si turno queda sin asignar &lt; 24 h |
| **Ley 2101** | Advertencia si planificación supera horas ordinarias semanales legales |

UI es-CO: *Programación de turnos* · *Plantilla* · *Rotación* · *Festivo*.

## Excepciones y flujos

| Tipo | Flujo | SLA sugerido |
| --- | --- | --- |
| **Marcación olvidada** | Colaborador solicita → supervisor aprueba → `manual_adjustment` | 48 h |
| **Llegada tarde** | Auto-flag; justificación opcional | Inmediato alerta |
| **Salida sin cierre** | Alerta supervisor + cierre forzado documentado | 4 h |
| **Horas extra** | Solicitud o detección → **M36** pre-aprobación | Antes del cierre periodo |
| **Incapacidad** | Adjunto soporte; no almacenar diagnóstico detallado | RH admin |
| **Permiso / vacaciones** | Workflow M11; bloquea marcación esperada | — |

## Motor de tiempo y novedades (CST)

Cálculo detallado en [ADR-007](../../../architecture/adr/ADR-007-colombian-labor-time-engine.md). Resumen UI:

| Concepto legal (es-CO) | Código export (ej.) | % ref. pack default |
| --- | --- | --- |
| Recargo nocturno | `RN` | 35 % |
| Hora extra diurna | `HED` | 25 % |
| Hora extra nocturna | `HEN` | 75 % |
| Dominical / festivo diurno | `DFD` | 75 % |
| Dominical / festivo nocturno | `DFN` | 110 % |
| Descanso compensatorio | `COMP` | horas acumuladas |

**Ventana nocturna default:** 21:00–06:00 (`America/Bogota`).  
**Ley 2101:** tope semanal ordinario según año de vigencia.

Disclaimers en UI: *«Cálculo referencial para novedades. La liquidación definitiva la realiza su sistema de nómina o asesor laboral.»*

## Integración hardware (ZKTeco, Hikvision, Dahua)

| OEM | Rol en M39 | Nivel |
| --- | --- | --- |
| **ZKTeco** | Terminales PUSH / ZKBioTime → eventos asistencia | H1 certificado |
| **Hikvision** | ISAPI attendance events | H1 certificado |
| **Dahua** | Misma tubería, adaptador H2 | Best effort |

Enrolamiento: `device_user_id` ↔ `staff_id` (no reutilizar plantilla biométrica raw en logs).

Pipeline: [integracion-reloj-biometrico-asistencia.md](../../../engineering/integracion-reloj-biometrico-asistencia.md).

**Moat D20:** un lector en torniquete puede emitir `AccessEvent` (M3/M12) y `TimeEntry` (M39) con un solo usuario enrolado.

## Export nómina y partners

| Destino | Formato v1 | Dirección |
| --- | --- | --- |
| **Genérico CSV** | `employer_nit`, `staff_doc`, `period`, `code`, `minutes` | Download |
| **Buk** | Layout acordado API/archivo | Integración partner |
| **Siigo / Nómina Cloud / Aleluya** | Plantilla por partner | Roadmap |
| **Contabilidad M13** | Causación horas como costo (opcional) | Import manual periodo |

Batch: `PayrollExportBatch` (M11) extendido con `rule_pack_id` y `validation_status`.

## Reportes y auditoría

| Reporte | Audiencia | Contenido |
| --- | --- | --- |
| **Libro de asistencia** | Admin PH, inspección | Entradas/salidas por día, firmas digitales opcionales |
| **Resumen novedades periodo** | Nómina | Buckets por código |
| **Tardanzas y ausencias** | Supervisor | Ranking equipo |
| **Cumplimiento Ley 2101** | Consejo (agregado) | % horas vs tope legal |
| **Auditoría de cambios** | M34 | Quién aprobó excepción, antes/después |

Hash de cierre periodo: `AttendancePeriodClose` inmutable tras **M36** opcional (`DUAL` admin + supervisor).

## Dashboards (M14)

Nuevos widgets DB-B / DB-A:

| KPI | ID | Fórmula breve |
| --- | --- | --- |
| Puntualidad marcación | KPI-RH-B02 | (existente DPT-05) |
| Huecos sin resolver | KPI-RH-B11 | `missing_punch` abiertos |
| HE pendientes aprobación | KPI-RH-B12 | `OvertimePreApproval` draft |
| Costo hora extraordinaria ref. | KPI-RH-F08 | minutos HE × tarifa ref. configurable |

## Modelo de datos (borrador API)

Identificadores inglés; etiquetas es-CO.

```
AttendancePolicy (coproperty_id, rule_pack_id, geo_enabled, biometric_enabled, tolerances)
TimeEntry (entry_id, staff_id, coproperty_id, shift_id?, type, at, source, device_id?, trust, geo?, consent_version?)
AttendanceException (exception_id, entry_id?, type, status, requested_by, approved_by?, workflow_id?)
OvertimePreApproval (...)
AttendancePeriod (coproperty_id, employer_nit, from, to, status open|closed)
TimeLedgerSnapshot (period_id, staff_id, buckets json, rule_pack_id, content_hash)
NoveltyExportBatch (...)
DeviceStaffMapping (device_id, device_user_id, staff_id)
```

Eventos dominio: `TimeEntryRecorded`, `AttendanceExceptionApproved`, `AttendancePeriodClosed`, `NoveltyExportGenerated`.

## Seguridad y Habeas Data

| Tema | Regla |
| --- | --- |
| **Biometría empleado** | Finalidad marcación; retención mínima; plantilla en dispositivo o vault cifrado; **G-DPA-BIO-STAFF** |
| **Geolocalización** | Opt-in; solo turno activo; coordenada puntual (**G-DPA-GEO**) |
| **RLS** | `app.coproperty_id` en todas las tablas operativas |
| **Logs** | Sin plantillas biométricas; enmascarar documento colaborador |

## Fases de entrega

| Fase | Alcance | Paridad benchmark |
| --- | --- | --- |
| **M39-A** | QR + app + turnos + excepciones básicas | B-01,04,09,12,13 |
| **M39-B** | Reloj ZKTeco/Hik + idempotencia | B-02,26 |
| **M39-C** | Motor CST + export CSV + libro asistencia | B-15…B-19, B-24 |
| **M39-D** | M36 HE + geo opcional + portfolio L1 | B-05,14,27 |
| **M39-E** | Conectores Buk/Siigo certificados | B-29,30 |

Orden programa: **M39-A** junto **M11 P1** (portería + vigilancia); **M39-B** tras **G-HW-OEM**; **M39-C** antes export comercial nómina.

## Competencia PH

Condominio software suele tener marcación **ligera** (iHabitar Staff). **GeoVictoria/Buk** ganan en ley laboral profunda. GestiaPH **une** PH + ley CO + hardware portería.

Moats: **D19–D22** en [benchmark](../../../product/benchmark-asistencia-geovictoria-buk.md).

## Gates

| Gate | Relación |
| --- | --- |
| **G-RH-LABORAL** | Copy y límites nómina |
| **G-RH-TIME-ENGINE** | Pack legal default |
| **G-RH-PAYROLL-EXPORT** | Partners Buk/Siigo |
| **G-DPA-GEO** | Marcación móvil geo |
| **G-DPA-BIO-STAFF** | Huella/facial staff |
| **G-HW-OEM** | Reloj H1 |

## Referencias

- [Disclaimers UI laboral](../../../product/disclaimers-m39-asistencia-laboral-ui.md)
- [Anexo biometría colaborador](../../../product/anexo-biometria-colaborador-habeas.md)
- [Wireframes M39](../../../archive/2026-12/programa/wireframes-texto-m39-asistencia.md)
- [Debate CHRO M39](../../../archive/2026-12/programa/debates/debate-chro-m39-asistencia.md)
- [Glosario es-CO](../../../product/glossario-es-co.md)
- [Hardware acceso](modulo-control-acceso-hardware.md)
- [M36 aprobaciones](modulo-workflows-aprobacion-firma-electronica.md)