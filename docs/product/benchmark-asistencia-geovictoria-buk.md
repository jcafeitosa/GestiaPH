---
title: Benchmark — Control de asistencia (GeoVictoria CO vs Buk CO)
status: draft
locale_producto: es-CO
mercado: Colombia
last_updated: 2026-12-08
references:
  - https://www.geovictoria.com/es-co/
  - https://www.buk.co/
  - modulo-control-asistencia-ponto-colombia.md
---

# Benchmark funcional — marcación y tiempo laboral

Referentes **horizontales** (no competidores PH puros): **GeoVictoria Colombia** (especialista tiempo y asistencia) y **Buk Colombia** (suite RH + nómina). GestiaPH absorve capacidades útiles en **M39**, integradas al ecosistema conjunto (**M11**, **M3**, **M12**, **M36**, **DPT-05**).

**Límite GestiaPH:** motor de **novedades y trazabilidad** + export a nómina; **no** operador PILA ni liquidador legal sustituto (**G-RH-LABORAL**, **G-RH-PAYROLL-EXPORT**).

## Resumen ejecutivo

| Dimensión | GeoVictoria (ref.) | Buk (ref.) | GestiaPH M39 (decisión CEO) |
| --- | --- | --- | --- |
| Posicionamiento | Asistencia, turnos, geolocalización, relojes | HR full + nómina CO | **Operación conjunto + portfolio L1** con reloj hardware y app Campo |
| Reloj biométrico | Fuerte (multi-marca) | Integraciones partner | **ZKTeco + Hikvision (H1)**; Dahua H2 vía mismo pipeline |
| App móvil geo | Geocerca, anti-fraude, offline | App colaborador | **App Campo** con **G-DPA-GEO** (opt-in, turno activo) |
| Motor ley CO | Recargos HE, nocturno, festivos | Nómina + novedades | **Motor parametrizable** CST + Ley 2101; revisión **G-RH-TIME-ENGINE** |
| Aprobación HE | Flujos supervisor | Flujos RH | **M36** (`SINGLE` supervisor → `DUAL` admin PH opcional) |
| Inspección laboral | Reportes auditoría | Reportes nómina | **Libro de asistencia** export PDF/Excel + hash auditoría **M34** |
| Payroll | Conectores múltiples | Nativo Buk | **Export** Siigo, Nómina Cloud, Aleluya, **Buk API/archivo**, formato genérico CSV |

## Matriz de capacidades (detalle)

Leyenda: **●** objetivo GA M39 · **◐** fase 2 / flag · **○** explícitamente fuera de scope v1 · **—** no aplica en PH staff típico.

| ID | Capacidad (es-CO) | GeoVictoria | Buk | M39 GestiaPH | Notas |
| --- | --- | --- | --- | --- | --- |
| B-01 | Marcación entrada / salida / pausa | ● | ● | ● | Tipos `clock_in`, `clock_out`, `break_start`, `break_end` |
| B-02 | Reloj físico huella | ● | ◐ | ● H1 | ZKTeco / Hikvision certificado |
| B-03 | Reloj facial + vivacidad | ● | ◐ | ◐ | Tras **G-DPA-BIO-STAFF**; no default |
| B-04 | QR kiosco portería | ● | ○ | ● P1 | Preferido MVP conjunto |
| B-05 | Marcación móvil con geocerca | ● | ● | ◐ | Consentimiento **G-DPA-GEO** |
| B-06 | Marcación web (PC fijo) | ● | ● | ○ | Riesgo fraude en portería; solo L1 back-office opcional |
| B-07 | Marcación telefónica / IVR | ● | ○ | ○ | Fuera v1; evaluar partner |
| B-08 | Offline + sincronización | ● | ◐ | ● Campo | Cola local app → API |
| B-09 | Planificación turnos / rotativas | ● | ● | ● | Hereda **StaffShift** M11; plantillas 24×7 vigilancia |
| B-10 | Turnos partidos (split) | ● | ◐ | ● | Común en aseo / portería |
| B-11 | Calendario festivos Colombia | ● | ● | ● | Tabla `co_holiday` + excepciones conjunto |
| B-12 | Detección llegada tarde / salida anticipada | ● | ● | ● | Excepciones con SLA supervisor |
| B-13 | Marcación faltante (hueco) | ● | ● | ● | Workflow reconciliación + justificación |
| B-14 | Horas extra **pre-aprobación** | ● | ● | ● | **M36** antes de contar como HE liquidable |
| B-15 | Motor recargo nocturno 35 % | ● | ● | ● | Parámetro legal versionado |
| B-16 | HE diurna 25 % / nocturna 75 % | ● | ● | ● | Sobre hora ordinaria calculada |
| B-17 | Dominical / festivo 75 % | ● | ● | ● | + compensatorio en lugar de dinero (política empleador) |
| B-18 | Festivo/nocturno compuesto | ● | ● | ● | Reglas CST Art. 168–179; tabla en ADR-007 |
| B-19 | Ley 2101 reducción jornada | ● | ● | ● | 46h/44h/42h según vigencia; alertas planificación |
| B-20 | Descanso compensatorio (tiempo) | ● | ● | ◐ | Registro; liquidación en export |
| B-21 | Banco de horas | ● | ◐ | ◐ | Flag tenant L1 |
| B-22 | Ausencias / incapacidades | ● | ● | ● | Enlace **LeaveRequest** M11; no diagnóstico clínico |
| B-23 | Permisos remunerados / no | ● | ● | ● | Catálogo configurable |
| B-24 | Reporte libro asistencia MinTrabajo | ● | ◐ | ● | Formato export + periodo; validación Legal |
| B-25 | Trazabilidad inmutable | ● | ◐ | ● | **M34** append-only; quién editó excepción |
| B-26 | Anti-duplicado / anti-passback marcación | ● | ◐ | ● | Idempotencia evento hardware |
| B-27 | Multi-sede (administradora) | ● | ● | ● | DB-A portfolio; `employer_nit` separado |
| B-28 | Multi-empleador (directo vs administradora) | ◐ | ● | ● | Modelo **employment** DPT-05 |
| B-29 | Integración nómina Buk | ◐ | ● nativo | ● export | Partner; no rebrand Buk |
| B-30 | Integración Siigo / Nómina Cloud | ◐ | ◐ | ● export | Archivo + API cuando exista |
| B-31 | Dashboard tiempo real | ● | ● | ● DB-B | Widget M14 KPI-RH |
| B-32 | Alertas push retraso / sin cierre | ● | ● | ● | App Campo + supervisor |
| B-33 | Reconocimiento facial visitante vs staff | ○ | ○ | — | Staff = M39; visitante = M3 |
| B-34 | Control por proyecto / centro costo | ● | ◐ | ◐ | Centro costo = `coproperty_id` + área |
| B-35 | API abierta marcaciones | ● | ◐ | ● | Webhooks + REST documentado gate 4 |

## Diferenciadores GestiaPH (moat frente a GeoVictoria/Buk solo)

| Diferencial | Descripción |
| --- | --- |
| **D19** | Misma identidad `staff_id` en **portería (M3)**, **reloj (M12/M39)**, **minuta**, **MQTT** y **OT M11** |
| **D20** | Reloj en torniquete del conjunto alimenta asistencia **y** evento acceso sin duplicar enrolamiento |
| **D21** | Administradora ve **portfolio** de marcación y costo hora vs órdenes mantenimiento (DB-A) |
| **D22** | Aprobación HE y actas disciplinarias con **M36** + expediente **M11** en un tenant |

## Gaps conscientes v1 (no prometer en marketing)

- Liquidación PILA y desprendible legal **certificado** (delegar a Buk/Siigo/etc.).
- IVR marcación telefónica.
- Reconocimiento facial staff en GA sin acta **G-DPA-BIO-STAFF**.
- Paridad certificada **Dahua** reloj asistencia (H2).

## Referencias

- [M39 — Control asistencia Colombia](modulo-control-asistencia-ponto-colombia.md)
- [ADR-007 — Motor tiempo laboral](../architecture/adr/ADR-007-colombian-labor-time-engine.md)
- [DPT-05 RH](departamento-rh-recursos-humanos.md)