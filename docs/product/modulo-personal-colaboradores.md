---
title: Módulo — Personal y colaboradores del conjunto
status: accepted
locale_producto: es-CO
mercado: Colombia
canonical_path: docs/product/modulo-personal-colaboradores.md
last_updated: 2026-12-08
---

# Personal del conjunto — gestión, app, seguimiento y evaluación

> **Departamento DPT-05 (Talento humano):** matriz completa, KPIs DB-B/DB-F y GPS en [departamento-rh-recursos-humanos.md](departamento-rh-recursos-humanos.md). Debate [debate-chro.md](../programa/debates/debate-chro.md) · [detalle es-CO](../programa/debates/debate-chro-detalle-es-co.md).

Diseño de producto para que GestiaPH administre **todo el personal operativo** de una **copropiedad** (y, en multi-conjunto, de la **empresa administradora** con asignaciones por conjunto). Complementa [mercado-inicial-colombia.md](mercado-inicial-colombia.md) (usuario “empleados del conjunto”) y se conecta con **portería (M3)**, **mantenimiento (M11)**, **MQTT** y **cartera** del conjunto.

**Límite explícito:** GestiaPH **no sustituye** un software de **nómina electrónica** ni asesoría laboral (CST, seguridad social, PILA). El núcleo ofrece **operación + expediente + trazabilidad + export**; la liquidación legal de nómina puede **causar asiento contable** en el módulo [contabilidad](modulo-contabilidad-dian-niif.md) vía import del proveedor de nómina.

## Convención PT (engenharia) → es-CO (UI)

| Evitar en UI CO | Usar en UI |
| --- | --- |
| Funcionário, RH genérico | **Colaborador** / **empleado del conjunto** |
| Taskboard | **Tablero de tareas** |
| Avaliação | **Evaluación de desempeño** |
| Ponto / batida | **Marcación** / **registro de asistencia** |
| Escala | **Turno** / **programación de turnos** |
| Holerite | **Desprendible de pago** / **comprobante de nómina** |

## Tipos de personal (dominio)

| Tipo | Descripción | Quién contrata (típico CO) | En GestiaPH |
| --- | --- | --- | --- |
| **Empleado directo del conjunto** | Vigilancia, aseo, mantenimiento, administrativo de portería | Copropiedad (administrador PH) | `employment: direct` + `coproperty_id` + NIT conjunto |
| **Colaborador de empresa administradora** | Mismo rol pero nómina de la administradora | Empresa administradora | `employment: management_company` + asignaciones `coproperty_id` |
| **Personal de proveedor** | Vigilancia outsourcada, jardinería, fumigación | Tercero (NIT proveedor) | `employment: vendor` + `vendor_id`; app **limitada**; evaluación → `VendorScorecard` (no `PerformanceReview` individual) |

**Roles operativos (catálogo configurable por conjunto):** vigilancia/portería, aseo y aseos, mantenimiento, jardinería, piscina, administrativo de conjunto, jefe de mantenimiento, otros.

## Personas y permisos

| Persona | Necesidad |
| --- | --- |
| **Administrador PH** | CRUD colaboradores, turnos, evaluaciones, reportes, aprobaciones |
| **Supervisor / jefe de área** | Tablero de equipo, asignar tareas, aprobar marcaciones, evaluar |
| **Colaborador** | App: tareas, agenda, marcación, notificaciones, documentos propios, solicitudes |
| **Contador / nómina (externo)** | Export expediente, conceptos, horas; sin acceso a evaluaciones subjetivas si política lo restringe |
| **Portería (turno activo)** | Minuta y visitantes (módulo existente); identidad ligada al mismo `staff_id` |

Un **usuario de login** puede ser colaborador en un conjunto y supervisor en otro (multi-tenant + RBAC por `coproperty_id`).

## Matriz funcional por perfil (resumen)

Detalle canónico en DPT-05. Perfiles **P-ADM**, **P-COP**, **P-CAM**:

| Bloque producto | P-ADM | P-COP | P-CAM |
| --- | --- | --- | --- |
| Alta/baja colaborador | Sí | Asignación sede | — |
| Expediente ajeno | Sí | Lectura portfolio | Solo propio |
| Turnos / marcación | Programar / aprobar | Dashboard portfolio | Registrar propia |
| Tablero tareas | Todo el conjunto | Agregado / drill-down | Mis tareas (+ equipo si supervisor) |
| Evaluación | Configurar y cerrar | Agregados | Ver propia publicada |
| Minuta M3 | Leer | Agregado | Crear (portería) |
| Export nómina | Generar | Por NIT empleador | — |
| GPS / geofence | Política conjunto | Plantilla grupo | **Consentimiento** obligatorio |

---

## App colaborador (GestiaPH Staff)

Experiencia en **app Campo nativa** (iOS Swift / Android Kotlin) — ver [apps móviles](modulo-apps-moviles-nativas.md); distinta del portal residente.

### 1. Tablero de tareas (taskboard)

- Vistas: **Mis tareas**, **Equipo** (solo supervisor), **Kanban** por estado.
- Estados sugeridos (es-CO): *Por hacer · En curso · En revisión · Hecho · Bloqueado*.
- Origen de tarea:
  - Manual (supervisor/admin).
  - **PQRS** / petición interna (ej. daño en zona común).
  - **Orden de mantenimiento** / proveedor.
  - **Checklist de turno** (portería: rondas, cierre de puertas).
  - **MQTT** (evento dispositivo → tarea automática, ej. alarma puerta).
- Campos: título, descripción, prioridad, fecha límite, zona/unidad, adjuntos, etiquetas, responsable, observadores.
- **Trazabilidad:** quién creó, asignó, movió estado, comentarios, fotos antes/después (evidencia).

### 2. Agenda

- Turnos publicados, tareas con hora, recordatorios de capacitación, citas médicas/ARL (solo recordatorio, no clínica).
- Sincronización opcional export **ICS** (v1); CalDAV fase posterior.
- Vista día/semana; zona horaria `America/Bogota`.

### 3. Notificaciones

- Push (FCM/Web Push), in-app, email; opcional WhatsApp para turnos críticos (política conjunto).
- Tipos: nueva tarea, cambio de turno, aprobación/rechazo solicitud, evaluación pendiente, alerta MQTT asignada, recordatorio marcación.
- Preferencias por colaborador (no spamear fuera de turno salvo emergencia).

### 4. Financiero (colaborador) — *no nómina completa*

Lo que sí encaja en GestiaPH sin ser software de nómina:

| Función | Descripción |
| --- | --- |
| **Desprendibles** | PDF/archivo cargado por admin o importado de integración; histórico consultable |
| **Anticipos / préstamos** | Solicitud, flujo aprobación, plan de descuento exportable a nómina externa |
| **Reembolsos de gastos** | Viáticos compras menores mantenimiento; recibo adjunto |
| **Resumen** | Solo lectura: conceptos del periodo (si integración lo provee) |

**Cartera del conjunto** (cuotas copropietarios) es otro módulo; no mezclar saldos de residentes con colaboradores en la misma pantalla.

### 5. RH (expediente digital)

| Bloque | Contenido |
| --- | --- |
| **Datos personales** | Documento CO, contacto, cargo, fecha ingreso, tipo contrato |
| **Documentos** | Contrato, afiliaciones (EPS/ARL/pensión/caja), exámenes, certificados, dotación |
| **Vacaciones y permisos** | Solicitud → aprobación supervisor → registro en expediente (días no liquida nómina) |
| **Capacitación** | Cursos obligatorios (convivencia, seguridad), evidencia de asistencia |
| **Disciplinario** | Llamados de atención con hechos, adjuntos, firma/ack colaborador (trazable) |
| **Evaluación de desempeño** | Ver sección siguiente |

Retención y acceso: **Habeas Data** (política conjunto), mínimo privilegio; logs de quién abrió expediente.

### 6. Seguimiento del colaborador (tracking operativo)

Objetivo: **monitorear cumplimiento operativo**, no vigilancia invasiva por defecto.

| Señal | Uso |
| --- | --- |
| **Marcación** | Entrada/salida y pausas; QR portería, app Campo, reloj biométrico — spec completa **[M39](modulo-control-asistencia-ponto-colombia.md)** (CST, Ley 2101, export nómina) |
| **Turno planificado vs real** | Alertas retraso, turno sin cierre, horas extra *reportadas* (aprobación supervisor) |
| **Tareas** | SLA, % completadas a tiempo, reincidencia de bloqueos |
| **Minuta de vigilancia** | Entradas ligadas a `staff_id` y turno (paridad Edifia/Portea) |
| **Eventos MQTT** | Accesos, aperturas, alarmas atribuibles a ronda o zona |
| **Ubicación** | **Opt-in** (`G-DPA-GEO`); solo turno activo; QR portería preferido MVP |

**Evaluación automática (KPIs):** score compuesto configurable por rol (ej. vigilancia: puntualidad marcación 30%, minutas completas 30%, tareas checklist 40%). IDs **KPI-RH-B01–B10** y **F01–F07** en [departamento-rh-recursos-humanos.md](departamento-rh-recursos-humanos.md).

### Trazabilidad GPS — consentimiento (Habeas)

| Regla | Detalle |
| --- | --- |
| Default | GPS **desactivado**; marcación QR o botón sin coordenadas |
| Activación | Política conjunto + texto versionado aceptado por colaborador |
| Alcance | Solo `StaffShift.status = active` |
| Almacenamiento | Coordenada puntual en `TimeEntry` si aplica; sin polilínea en GA |
| Revocación | Vuelta a QR sin penalización automática en nómina export |

Texto legal definitivo: consultar abogado (Ley 1581). Ver debate CHRO rodadas 5–6.

## Órdenes de trabajo (M11 — núcleo operativo COO)

Spec transversal con [patrimonio M23](modulo-patrimonio-activos.md), [proveedores M24](modulo-proveedores-contratos.md) y [OPS-WF05](../programa/wireframes-texto-ops-wf.md).

| Campo / concepto | Regla |
| --- | --- |
| `work_order_id` | Identificador único por `coproperty_id` |
| `priority` | `routine` · `high` · `emergency` — emergencia: meta asignación < 2 h (SLA COO) |
| `source_type` | `pqrs` · `mqtt` · `inspection` · `preventive_plan` · `manual` |
| `asset_id` | Obligatorio en correctivo si el activo está catalogado; nullable con reporte mensual de huecos |
| `assignee_staff_id` / `vendor_id` | Cuadrilla interna o proveedor contratado |
| `status` | `open` · `assigned` · `in_progress` · `waiting_parts` · `closed` · `cancelled` |

**MQTT (M12):** eventos con `service_impact` crean OT sugerida; debounce 15 min (**G-OPS-02**); idempotencia por `device_event_id`.

**Eventos dominio:** `WorkOrderCreated`, `WorkOrderAssigned`, `WorkOrderCompleted`.

**Criterios de acepte (documentación):** PQRS → OT enlazable; cierre con foto; widget M14 alerta OT emergencia sin asignar > 2 h; blackout M7 desde preventivo.

### 7. Evaluación de desempeño

- **Ciclos** (trimestral/semestral) definidos por administrador.
- **Rúbricas** por rol (competencias + metas medibles ligadas a KPIs del sistema).
- **Flujo:** autorregistro opcional → supervisor → cierre administrador PH.
- **Feedback 360** solo donde tenga sentido (ej. jefe mantenimiento) y con consentimiento; **no** ratings públicos de vigilancia por residentes (riesgo legal y conflicto).
- Resultado: plan de mejora, capacitación asignada, historial en expediente.

---

## Consola web (administrador / supervisor)

- Directorio de colaboradores y organigrama simple (supervisor → equipo).
- Programación de **turnos** (plantillas semanales, festivos CO).
- Tablero global del conjunto (todas las áreas).
- Reportes: asistencia, horas, tareas, evaluaciones, incidentes, costo hora-hombre vs órdenes mantenimiento.
- Comparativo multi-conjunto para **empresa administradora**.

---

## Integraciones previstas

| Sistema | Propósito |
| --- | --- |
| **Libro contable GestiaPH** | Causación nómina importada, provisiones, servicios |
| **Socio nómina electrónica** (API o archivo) | Envío horas, novedades, import desprendibles — proveedor a definir en CO |
| **MQTT** | `coproperty/{id}/staff/{staff_id}/…` eventos y comandos permitidos |
| **Portería / acceso** | Mismo `staff_id` en minuta, torniquete, citofonía |
| **PQRS / mantenimiento** | Asignación automática por área o cuadrilla |

---

## Modelo de datos (borrador API)

Identificadores en inglés; etiquetas UI es-CO.

```
StaffMember (staff_id, person_id, employment_type, employer_nit, vendor_id?, default_coproperty_id)
StaffAssignment (staff_id, coproperty_id, role_code, supervisor_staff_id?, active)
StaffShift (shift_id, staff_id, coproperty_id, starts_at, ends_at, location_zone?, status)
TimeEntry (entry_id, staff_id, shift_id?, type, at, source, geo?, consent_geo_version?)
WorkTask (task_id, coproperty_id, status, assignee_staff_id?, source_type, source_id?, due_at, …)
TaskActivity (audit trail)
StaffDocument (document_type, storage_ref, expires_at?)
LeaveRequest (vacation|permission, status workflow)
PaySlipArtifact (period, file_ref, imported_from?)
PayrollExportBatch (period, employer_nit, file_ref, validation_status)
PerformanceReview (cycle_id, staff_id, rubric_scores, status)  # no vendor individuo
StaffKpiSnapshot (period, staff_id, metrics json)
StaffGeoConsent (staff_id, policy_version, granted_at, revoked_at?)
```

RLS: `coproperty_id` en filas operativas DB-B; exports DB-F por `employer_nit` + tenant.

---

## Fases de entrega

| Fase | Alcance | Valor |
| --- | --- | --- |
| **P1 — Operación** | Staff + roles, turnos, tablero tareas, marcación QR/app (**M39-A**), notificaciones, minuta ligada a turno | Sustituye WhatsApp/Excel para cuadrillas |
| **P2 — Expediente** | Documentos RH, permisos/vacaciones, reembolsos, desprendibles manuales | Gobierno y auditoría |
| **P3 — KPIs y evaluación** | Snapshots, rúbricas, ciclos, reportes consejo (agregados, sin datos sensibles) | Diferenciación vs apps solo portería |
| **P4 — Integración nómina + MQTT avanzado** | **M39** reloj + motor novedades + export Buk/Siigo, tareas desde alarmas, geofence opcional | Escala administradoras |

Orden respecto al roadmap general: **P1** después de portería/PQRS base (tareas internas y turnos de vigilancia); **P2–P3** en paralelo a cartera si el comprador es administradora grande.

---

## Competencia (referencia rápida)

| Vendor | Qué hace hoy **[V]** | Hueco GestiaPH |
| --- | --- | --- |
| Edifia | Directorio guardas, minuta, tareas tablero en admin | App colaborador dedicada + marcación + KPI + MQTT |
| SmartPH | Mención nómina en marketing | Profundidad RH + tracking turno |
| Mi Conjunto / Portea | Portería, pánico, rondas | Expediente + evaluación + financiero colaborador |
| SIPHO / Helisa | Nómina/contabilidad pesada | UX móvil operativa unificada |

---

## Riesgos y decisiones

1. **Ley laboral colombiana:** validar con abogado flujos disciplinarios, horas extra, outsourcing vigilancia.
2. **Privacidad:** **G-DPA-GEO** antes de geofence en producción; política escrita + consentimiento colaborador.
3. **No prometer nómina DIAN** sin integración certificada.
4. **Proveedor vs empleado:** no mezclar en mismo flujo de evaluación sin contrato claro.

## Referencias

- [M39 — Control de asistencia y marcación (Colombia)](modulo-control-asistencia-ponto-colombia.md)
- [Mercado inicial Colombia](mercado-inicial-colombia.md)
- [Glosario es-CO](glossario-es-co.md)
- [Competencia PH Colombia](competencia-ph-colombia.md)
- [Arquitectura](../architecture/overview.md)

---

---
title: Módulo — Personal y colaboradores del conjunto
status: draft
locale_producto: es-CO
mercado: Colombia
canonical_path: docs/product/modulo-personal-colaboradores.md
last_updated: 2026-12-08
---

# Personal del conjunto — gestión, App Campo, seguimiento y evaluación

Especificación de producto para **colaboradores operativos** en GestiaPH. Complementa [departamento-rh-recursos-humanos.md](departamento-rh-recursos-humanos.md) (**DPT-05**). Conecta **M3** (portería/minuta), **M11** (mantenimiento) y **App Campo** (PWA; ver debate CPO UX-D6).

**Límite explícito:** GestiaPH **no** sustituye software de **nómina electrónica** ni liquida **PILA**. Núcleo = **operación + expediente + trazabilidad + export**; causación contable vía import en contabilidad cuando exista integración.

## Convención PT (ingeniería) → es-CO (UI)

| Evitar en UI CO | Usar en UI |
| --- | --- |
| Funcionário, RH genérico | **Colaborador** / **empleado del conjunto** |
| Taskboard | **Tablero de tareas** |
| Avaliação | **Evaluación de desempeño** |
| Ponto / batida | **Marcación** / **registro de asistencia** |
| Escala | **Turno** / **programación de turnos** |

## Tipos de personal (dominio)

| Tipo | `employment_type` | Empleador típico | En GestiaPH |
| --- | --- | --- | --- |
| Empleado directo del conjunto | `direct` | Copropiedad | `coproperty_id` + NIT conjunto |
| Colaborador administradora | `management_company` | Empresa administradora | Asignaciones multi `coproperty_id` |
| Personal de proveedor | `vendor` | Tercero (NIT proveedor) | `vendor_id`; app y evaluación limitadas |

**Roles operativos:** vigilancia/portería, aseo, mantenimiento, jardinería, piscina, jefe de mantenimiento, administrativo de conjunto (catálogo configurable).

## Matriz funcional por perfil (resumen ejecutable)

Misma matriz canónica que DPT-05; detalle y KPIs en [departamento-rh-recursos-humanos.md](departamento-rh-recursos-humanos.md).

| Bloque producto | P-ADM (`admin_ph`) | P-COP (`hr_coordinator`) | P-CAM (`porteria`/`staff`) |
| --- | --- | --- | --- |
| Alta/baja colaborador | Sí | Asignación sede | — |
| Expediente completo ajeno | Sí | Lectura portfolio | Solo propio |
| Turnos | Programar | Ver/editar multi-sede | Ver propios |
| Marcación | Aprobar excepciones | Dashboard portfolio | Registrar propia |
| Tablero tareas | Todo el conjunto | Agregado / drill-down | Mis tareas + equipo si supervisor |
| Evaluación | Configurar y cerrar | Agregados | Ver propia publicada |
| Minuta M3 | Leer | Agregado | Crear (portería) |
| Órdenes M11 | Asignar | Leer | Ejecutar |
| Export nómina | Generar | Por NIT empleador | — |
| GPS / geofence | Política conjunto | Plantilla grupo | **Consentimiento** obligatorio |

## App colaborador (GestiaPH Staff / App Campo)

### 1. Tablero de tareas

- Vistas: **Mis tareas**, **Equipo** (supervisor), **Kanban** por estado (*Por hacer · En curso · En revisión · Hecho · Bloqueado*).
- Orígenes: manual, **PQRS**, orden **M11**, checklist turno, MQTT (fase posterior).
- Trazabilidad: `TaskActivity`, comentarios, fotos evidencia.

### 2. Agenda

Turnos publicados, tareas con hora, recordatorios capacitación; `America/Bogota`; export ICS fase posterior.

### 3. Notificaciones

Push / in-app / email; tipos: tarea, turno, aprobación, evaluación pendiente, alerta MQTT.

### 4. Financiero colaborador (no nómina completa)

Desprendibles importados, anticipos con aprobación, reembolsos con recibo; **sin** mezclar cartera de residentes.

### 5. Expediente digital (RH)

Datos personales, documentos, permisos/vacaciones (workflow operativo), capacitación, disciplinario trazable, evaluaciones.

### 6. Seguimiento operativo

| Señal | Uso |
| --- | --- |
| Marcación | Entrada/salida; **QR portería** MVP |
| Turno planificado vs real | Alertas retraso y turno abierto |
| Tareas | SLA y cumplimiento |
| Minuta | Ligada a `staff_id` y `shift_id` |
| MQTT | Eventos de ronda / acceso |
| Ubicación | Solo según política Habeas (siguiente sección) |

### 7. Evaluación de desempeño

Ciclos por rol, rúbricas, flujo supervisor → administrador; KPIs del sistema como **insumo**, no sustitución de juicio humano. **Sin** 360 público con residentes para vigilancia.

## Trazabilidad GPS y check-in — consentimiento (Habeas)

| Regla | Detalle |
| --- | --- |
| Default | **Desactivado** GPS; marcación por **QR** en portería o botón app sin coordenadas |
| Activación | Administrador habilita política en conjunto + colaborador acepta texto versionado |
| Alcance | Solo con **turno activo** (`StaffShift.status = active`) |
| Almacenamiento | Coordenada puntual en `TimeEntry` si aplica; **no** polilínea continua en GA |
| Auditoría | Quién activó política, quién consintió, quién consultó histórico geo |
| Revocación | Colaborador puede revocar consentimiento; sistema cae a QR sin penalización automática en nómina |

Texto legal definitivo: **consultar abogado** (Ley 1581). Ver [debate-chro.md](../programa/debates/debate-chro.md) rodadas 5–6.

## KPIs (referencia rápida)

- **Operación (DB-B):** KPI-RH-B01 … B10 en [departamento-rh-recursos-humanos.md](departamento-rh-recursos-humanos.md).
- **Cierre nómina/import (DB-F):** KPI-RH-F01 … F07 en el mismo documento.

## Consola web (administrador / supervisor)

Directorio, organigrama simple, programación turnos (festivos CO), tablero global, reportes asistencia/tareas/evaluaciones, comparativo multi-conjunto para **P-COP**.

## Integraciones previstas

| Sistema | Propósito |
| --- | --- |
| Libro contable (M13) | Asientos post-import nómina |
| Proveedor nómina CO | Export novedades; import desprendibles (**sin PILA**) |
| MQTT (M12) | Tareas y alertas |
| Portería (M3) | `staff_id` en minuta y acceso |

## Modelo de datos (borrador API)

```
StaffMember (staff_id, person_id, employment_type, employer_nit, vendor_id?)
StaffAssignment (staff_id, coproperty_id, role_code, supervisor_staff_id?, active)
StaffShift (shift_id, staff_id, coproperty_id, starts_at, ends_at, status)
TimeEntry (entry_id, staff_id, shift_id?, type, at, source, geo?, consent_geo_version?)
WorkTask (task_id, coproperty_id, status, assignee_staff_id?, source_type, due_at, …)
TaskActivity (audit trail)
StaffDocument (document_type, storage_ref, expires_at?)
LeaveRequest (vacation|permission, status)
PaySlipArtifact (period, file_ref, imported_from?)
PayrollExportBatch (period, employer_nit, file_ref, validation_status)
PerformanceReview (cycle_id, staff_id, rubric_scores, status)
StaffKpiSnapshot (period, staff_id, metrics json)
StaffGeoConsent (staff_id, policy_version, granted_at, revoked_at?)
```

RLS: `coproperty_id` en filas operativas DB-B; exports DB-F por `employer_nit` + tenant.

## Fases de entrega

| Fase | Alcance |
| --- | --- |
| **P1 — Operación** | Staff, turnos, tablero, marcación QR, notificaciones, minuta + turno |
| **P2 — Expediente** | Documentos, permisos, reembolsos, desprendibles manuales/import |
| **P3 — KPIs y evaluación** | Snapshots, rúbricas, reportes consejo agregados |
| **P4 — Integración** | Export nómina partner, MQTT avanzado, geofence opt-in |

## Riesgos

1. Laboral CO: validar outsourcing vigilancia y horas extra con abogado.
2. Privacidad: **G-DPA-GEO** antes de geofence en producción.
3. No prometer nómina DIAN/PILA sin partner certificado.

## Referencias

- [DPT-05 Recursos Humanos](departamento-rh-recursos-humanos.md)
- [Debate CHRO](../programa/debates/debate-chro.md)
- [Mercado inicial Colombia](mercado-inicial-colombia.md)
- [Glosario es-CO](glossario-es-co.md)

---

---
title: Módulo — Personal y colaboradores del conjunto
status: draft
locale_producto: es-CO
mercado: Colombia
canonical_path: docs/product/modulo-personal-colaboradores.md
last_updated: 2026-12-08
---

# Personal del conjunto — gestión, App Campo, seguimiento y evaluación

Especificación de producto para **colaboradores operativos** en GestiaPH. Complementa [departamento-rh-recursos-humanos.md](departamento-rh-recursos-humanos.md) (**DPT-05**). Conecta **M3** (portería/minuta), **M11** (mantenimiento) y **App Campo** (PWA; ver debate CPO UX-D6).

**Límite explícito:** GestiaPH **no** sustituye software de **nómina electrónica** ni liquida **PILA**. Núcleo = **operación + expediente + trazabilidad + export**; causación contable vía import en contabilidad cuando exista integración.

## Convención PT (ingeniería) → es-CO (UI)

| Evitar en UI CO | Usar en UI |
| --- | --- |
| Funcionário, RH genérico | **Colaborador** / **empleado del conjunto** |
| Taskboard | **Tablero de tareas** |
| Avaliação | **Evaluación de desempeño** |
| Ponto / batida | **Marcación** / **registro de asistencia** |
| Escala | **Turno** / **programación de turnos** |

## Tipos de personal (dominio)

| Tipo | `employment_type` | Empleador típico | En GestiaPH |
| --- | --- | --- | --- |
| Empleado directo del conjunto | `direct` | Copropiedad | `coproperty_id` + NIT conjunto |
| Colaborador administradora | `management_company` | Empresa administradora | Asignaciones multi `coproperty_id` |
| Personal de proveedor | `vendor` | Tercero (NIT proveedor) | `vendor_id`; app y evaluación limitadas |

**Roles operativos:** vigilancia/portería, aseo, mantenimiento, jardinería, piscina, jefe de mantenimiento, administrativo de conjunto (catálogo configurable).

## Matriz funcional por perfil (resumen ejecutable)

Misma matriz canónica que DPT-05; detalle y KPIs en [departamento-rh-recursos-humanos.md](departamento-rh-recursos-humanos.md).

| Bloque producto | P-ADM (`admin_ph`) | P-COP (`hr_coordinator`) | P-CAM (`porteria`/`staff`) |
| --- | --- | --- | --- |
| Alta/baja colaborador | Sí | Asignación sede | — |
| Expediente completo ajeno | Sí | Lectura portfolio | Solo propio |
| Turnos | Programar | Ver/editar multi-sede | Ver propios |
| Marcación | Aprobar excepciones | Dashboard portfolio | Registrar propia |
| Tablero tareas | Todo el conjunto | Agregado / drill-down | Mis tareas + equipo si supervisor |
| Evaluación | Configurar y cerrar | Agregados | Ver propia publicada |
| Minuta M3 | Leer | Agregado | Crear (portería) |
| Órdenes M11 | Asignar | Leer | Ejecutar |
| Export nómina | Generar | Por NIT empleador | — |
| GPS / geofence | Política conjunto | Plantilla grupo | **Consentimiento** obligatorio |

## App colaborador (GestiaPH Staff / App Campo)

### 1. Tablero de tareas

- Vistas: **Mis tareas**, **Equipo** (supervisor), **Kanban** por estado (*Por hacer · En curso · En revisión · Hecho · Bloqueado*).
- Orígenes: manual, **PQRS**, orden **M11**, checklist turno, MQTT (fase posterior).
- Trazabilidad: `TaskActivity`, comentarios, fotos evidencia.

### 2. Agenda

Turnos publicados, tareas con hora, recordatorios capacitación; `America/Bogota`; export ICS fase posterior.

### 3. Notificaciones

Push / in-app / email; tipos: tarea, turno, aprobación, evaluación pendiente, alerta MQTT.

### 4. Financiero colaborador (no nómina completa)

Desprendibles importados, anticipos con aprobación, reembolsos con recibo; **sin** mezclar cartera de residentes.

### 5. Expediente digital (RH)

Datos personales, documentos, permisos/vacaciones (workflow operativo), capacitación, disciplinario trazable, evaluaciones.

### 6. Seguimiento operativo

| Señal | Uso |
| --- | --- |
| Marcación | Entrada/salida; **QR portería** MVP |
| Turno planificado vs real | Alertas retraso y turno abierto |
| Tareas | SLA y cumplimiento |
| Minuta | Ligada a `staff_id` y `shift_id` |
| MQTT | Eventos de ronda / acceso |
| Ubicación | Solo según política Habeas (siguiente sección) |

### 7. Evaluación de desempeño

Ciclos por rol, rúbricas, flujo supervisor → administrador; KPIs del sistema como **insumo**, no sustitución de juicio humano. **Sin** 360 público con residentes para vigilancia.

## Trazabilidad GPS y check-in — consentimiento (Habeas)

| Regla | Detalle |
| --- | --- |
| Default | **Desactivado** GPS; marcación por **QR** en portería o botón app sin coordenadas |
| Activación | Administrador habilita política en conjunto + colaborador acepta texto versionado |
| Alcance | Solo con **turno activo** (`StaffShift.status = active`) |
| Almacenamiento | Coordenada puntual en `TimeEntry` si aplica; **no** polilínea continua en GA |
| Auditoría | Quién activó política, quién consintió, quién consultó histórico geo |
| Revocación | Colaborador puede revocar consentimiento; sistema cae a QR sin penalización automática en nómina |

Texto legal definitivo: **consultar abogado** (Ley 1581). Ver [debate-chro.md](../programa/debates/debate-chro.md) rodadas 5–6.

## KPIs (referencia rápida)

- **Operación (DB-B):** KPI-RH-B01 … B10 en [departamento-rh-recursos-humanos.md](departamento-rh-recursos-humanos.md).
- **Cierre nómina/import (DB-F):** KPI-RH-F01 … F07 en el mismo documento.

## Consola web (administrador / supervisor)

Directorio, organigrama simple, programación turnos (festivos CO), tablero global, reportes asistencia/tareas/evaluaciones, comparativo multi-conjunto para **P-COP**.

## Integraciones previstas

| Sistema | Propósito |
| --- | --- |
| Libro contable (M13) | Asientos post-import nómina |
| Proveedor nómina CO | Export novedades; import desprendibles (**sin PILA**) |
| MQTT (M12) | Tareas y alertas |
| Portería (M3) | `staff_id` en minuta y acceso |

## Modelo de datos (borrador API)

```
StaffMember (staff_id, person_id, employment_type, employer_nit, vendor_id?)
StaffAssignment (staff_id, coproperty_id, role_code, supervisor_staff_id?, active)
StaffShift (shift_id, staff_id, coproperty_id, starts_at, ends_at, status)
TimeEntry (entry_id, staff_id, shift_id?, type, at, source, geo?, consent_geo_version?)
WorkTask (task_id, coproperty_id, status, assignee_staff_id?, source_type, due_at, …)
TaskActivity (audit trail)
StaffDocument (document_type, storage_ref, expires_at?)
LeaveRequest (vacation|permission, status)
PaySlipArtifact (period, file_ref, imported_from?)
PayrollExportBatch (period, employer_nit, file_ref, validation_status)
PerformanceReview (cycle_id, staff_id, rubric_scores, status)
StaffKpiSnapshot (period, staff_id, metrics json)
StaffGeoConsent (staff_id, policy_version, granted_at, revoked_at?)
```

RLS: `coproperty_id` en filas operativas DB-B; exports DB-F por `employer_nit` + tenant.

## Fases de entrega

| Fase | Alcance |
| --- | --- |
| **P1 — Operación** | Staff, turnos, tablero, marcación QR, notificaciones, minuta + turno |
| **P2 — Expediente** | Documentos, permisos, reembolsos, desprendibles manuales/import |
| **P3 — KPIs y evaluación** | Snapshots, rúbricas, reportes consejo agregados |
| **P4 — Integración** | Export nómina partner, MQTT avanzado, geofence opt-in |

## Riesgos

1. Laboral CO: validar outsourcing vigilancia y horas extra con abogado.
2. Privacidad: **G-DPA-GEO** antes de geofence en producción.
3. No prometer nómina DIAN/PILA sin partner certificado.

## Referencias

- [DPT-05 Recursos Humanos](departamento-rh-recursos-humanos.md)
- [Debate CHRO](../programa/debates/debate-chro.md)
- [Mercado inicial Colombia](mercado-inicial-colombia.md)
- [Glosario es-CO](glossario-es-co.md)

---

---
title: Módulo — Personal y colaboradores del conjunto (M11)
status: draft
locale_producto: es-CO
module_id: M11
last_updated: 2026-12-08
mercado: Colombia
references:
  - modulo-patrimonio-activos.md
  - modulo-proveedores-contratos.md
  - departamento-administrativo-operaciones.md
---

# Personal del conjunto — gestión, app, seguimiento y evaluación (M11)

Diseño de producto para que GestiaPH administre **todo el personal operativo** de una **copropiedad** (y, en multi-conjunto, de la **empresa administradora** con asignaciones por conjunto). Complementa [mercado-inicial-colombia.md](mercado-inicial-colombia.md) (usuario “empleados del conjunto”) y se conecta con **portería**, **mantenimiento**, **MQTT** y **cartera** del conjunto.

**Límite explícito:** GestiaPH **no sustituye** un software de **nómina electrónica** ni asesoría laboral (CST, seguridad social, PILA). El núcleo ofrece **operación + expediente + trazabilidad + export**; la liquidación legal de nómina puede **causar asiento contable** en el módulo [contabilidad](modulo-contabilidad-dian-niif.md) vía import del proveedor de nómina.

## Convención PT (engenharia) → es-CO (UI)

| Evitar en UI CO | Usar en UI |
| --- | --- |
| Funcionário, RH genérico | **Colaborador** / **empleado del conjunto** |
| Taskboard | **Tablero de tareas** |
| Avaliação | **Evaluación de desempeño** |
| Ponto / batida | **Marcación** / **registro de asistencia** |
| Escala | **Turno** / **programación de turnos** |
| Holerite | **Desprendible de pago** / **comprobante de nómina** |

## Tipos de personal (dominio)

| Tipo | Descripción | Quién contrata (típico CO) | En GestiaPH |
| --- | --- | --- | --- |
| **Empleado directo del conjunto** | Vigilancia, aseo, mantenimiento, administrativo de portería | Copropiedad (administrador PH) | `employment: direct` + `coproperty_id` |
| **Colaborador de empresa administradora** | Mismo rol pero nómina de la administradora | Empresa administradora | `employment: management_company` + asignaciones `coproperty_id` |
| **Personal de proveedor** | Vigilancia outsourcada, jardinería, fumigación | Tercero (NIT proveedor) | `employment: vendor` + `vendor_id`; acceso app **limitado** (tareas/contrato) |

**Roles operativos (catálogo configurable por conjunto):** vigilancia/portería, aseo y aseos, mantenimiento, jardinería, piscina, administrativo de conjunto, jefe de mantenimiento, otros.

## Personas y permisos

| Persona | Necesidad |
| --- | --- |
| **Administrador PH** | CRUD colaboradores, turnos, evaluaciones, reportes, aprobaciones |
| **Supervisor / jefe de área** | Tablero de equipo, asignar tareas, aprobar marcaciones, evaluar |
| **Colaborador** | App: tareas, agenda, marcación, notificaciones, documentos propios, solicitudes |
| **Contador / nómina (externo)** | Export expediente, conceptos, horas; sin acceso a evaluaciones subjetivas si política lo restringe |
| **Portería (turno activo)** | Minuta y visitantes (módulo existente); identidad ligada al mismo `staff_id` |

Un **usuario de login** puede ser colaborador en un conjunto y supervisor en otro (multi-tenant + RBAC por `coproperty_id`).

---

## Órdenes de trabajo (M11 — núcleo operativo COO)

Spec transversal con [patrimonio M15](modulo-patrimonio-activos.md), [proveedores M16](modulo-proveedores-contratos.md) y [OPS-WF05](../programa/wireframes-texto-ops-wf.md).

| Campo / concepto | Regla |
| --- | --- |
| `work_order_id` | Identificador único por `coproperty_id` |
| `priority` | `routine` · `high` · `emergency` — emergencia: meta asignación < 2 h (SLA COO) |
| `source_type` | `pqrs` · `mqtt` · `inspection` · `preventive_plan` · `manual` |
| `asset_id` | Obligatorio en correctivo si el activo está catalogado; nullable con reporte mensual de huecos |
| `assignee_staff_id` / `vendor_id` | Cuadrilla interna o proveedor contratado |
| `status` | `open` · `assigned` · `in_progress` · `waiting_parts` · `closed` · `cancelled` |

**MQTT (M12):** eventos con `service_impact` crean OT sugerida; debounce 15 min (G-OPS-02). Sin tormenta de duplicados: idempotencia por `device_event_id`.

**Eventos dominio (inglés):** `WorkOrderCreated`, `WorkOrderAssigned`, `WorkOrderCompleted`.

**Criterios de acepte (documentación):**

1. PQRS de daño en zona común genera OT enlazable desde consola admin.
2. OT cerrada con evidencia foto y `asset_id` cuando aplica.
3. Dashboard M14: OT emergencia sin asignar > 2 h.
4. Blackout M7 puede originarse desde OT preventivo programado.

---

## App colaborador (GestiaPH Staff)

Experiencia móvil (PWA o nativa posterior) distinta del portal residente.

### 1. Tablero de tareas (taskboard)

- Vistas: **Mis tareas**, **Equipo** (solo supervisor), **Kanban** por estado.
- Estados sugeridos (es-CO): *Por hacer · En curso · En revisión · Hecho · Bloqueado*.
- Origen de tarea:
  - Manual (supervisor/admin).
  - **PQRS** / petición interna (ej. daño en zona común).
  - **Orden de mantenimiento** / proveedor.
  - **Checklist de turno** (portería: rondas, cierre de puertas).
  - **MQTT** (evento dispositivo → tarea automática, ej. alarma puerta).
- Campos: título, descripción, prioridad, fecha límite, zona/unidad, adjuntos, etiquetas, responsable, observadores.
- **Trazabilidad:** quién creó, asignó, movió estado, comentarios, fotos antes/después (evidencia).

### 2. Agenda

- Turnos publicados, tareas con hora, recordatorios de capacitación, citas médicas/ARL (solo recordatorio, no clínica).
- Sincronización opcional export **ICS** (v1); CalDAV fase posterior.
- Vista día/semana; zona horaria `America/Bogota`.

### 3. Notificaciones

- Push (FCM/Web Push), in-app, email; opcional WhatsApp para turnos críticos (política conjunto).
- Tipos: nueva tarea, cambio de turno, aprobación/rechazo solicitud, evaluación pendiente, alerta MQTT asignada, recordatorio marcación.
- Preferencias por colaborador (no spamear fuera de turno salvo emergencia).

### 4. Financiero (colaborador) — *no nómina completa*

Lo que sí encaja en GestiaPH sin ser software de nómina:

| Función | Descripción |
| --- | --- |
| **Desprendibles** | PDF/archivo cargado por admin o importado de integración; histórico consultable |
| **Anticipos / préstamos** | Solicitud, flujo aprobación, plan de descuento exportable a nómina externa |
| **Reembolsos de gastos** | Viáticos compras menores mantenimiento; recibo adjunto |
| **Resumen** | Solo lectura: conceptos del periodo (si integración lo provee) |

**Cartera del conjunto** (cuotas copropietarios) es otro módulo; no mezclar saldos de residentes con colaboradores en la misma pantalla.

### 5. RH (expediente digital)

| Bloque | Contenido |
| --- | --- |
| **Datos personales** | Documento CO, contacto, cargo, fecha ingreso, tipo contrato |
| **Documentos** | Contrato, afiliaciones (EPS/ARL/pensión/caja), exámenes, certificados, dotación |
| **Vacaciones y permisos** | Solicitud → aprobación supervisor → registro en expediente (días no liquida nómina) |
| **Capacitación** | Cursos obligatorios (convivencia, seguridad), evidencia de asistencia |
| **Disciplinario** | Llamados de atención con hechos, adjuntos, firma/ack colaborador (trazable) |
| **Evaluación de desempeño** | Ver sección siguiente |

Retención y acceso: **Habeas Data** (política conjunto), mínimo privilegio; logs de quién abrió expediente.

### 6. Seguimiento del colaborador (tracking operativo)

Objetivo: **monitorear cumplimiento operativo**, no vigilancia invasiva por defecto.

| Señal | Uso |
| --- | --- |
| **Marcación** | Entrada/salida y pausas; opción QR en portería o app con geofence del conjunto |
| **Turno planificado vs real** | Alertas retraso, turno sin cierre, horas extra *reportadas* (aprobación supervisor) |
| **Tareas** | SLA, % completadas a tiempo, reincidencia de bloqueos |
| **Minuta de vigilancia** | Entradas ligadas a `staff_id` y turno (paridad Edifia/Portea) |
| **Eventos MQTT** | Accesos, aperturas, alarmas atribuibles a ronda o zona |
| **Ubicación** | **Opt-in** solo durante turno activo y solo si el conjunto activa política; registro en auditoría |

**Evaluación automática (KPIs):** score compuesto configurable por rol (ej. vigilancia: puntualidad marcación 30%, minutas completas 30%, tareas checklist 40%).

### 7. Evaluación de desempeño

- **Ciclos** (trimestral/semestral) definidos por administrador.
- **Rúbricas** por rol (competencias + metas medibles ligadas a KPIs del sistema).
- **Flujo:** autorregistro opcional → supervisor → cierre administrador PH.
- **Feedback 360** solo donde tenga sentido (ej. jefe mantenimiento) y con consentimiento; **no** ratings públicos de vigilancia por residentes (riesgo legal y conflicto).
- Resultado: plan de mejora, capacitación asignada, historial en expediente.

---

## Consola web (administrador / supervisor)

- Directorio de colaboradores y organigrama simple (supervisor → equipo).
- Programación de **turnos** (plantillas semanales, festivos CO).
- Tablero global del conjunto (todas las áreas).
- Reportes: asistencia, horas, tareas, evaluaciones, incidentes, costo hora-hombre vs órdenes mantenimiento.
- Comparativo multi-conjunto para **empresa administradora**.

---

## Integraciones previstas

| Sistema | Propósito |
| --- | --- |
| **Libro contable GestiaPH** | Causación nómina importada, provisiones, servicios |
| **Socio nómina electrónica** (API o archivo) | Envío horas, novedades, import desprendibles — proveedor a definir en CO |
| **MQTT** | `coproperty/{id}/staff/{staff_id}/…` eventos y comandos permitidos |
| **Portería / acceso** | Mismo `staff_id` en minuta, torniquete, citofonía |
| **PQRS / mantenimiento** | Asignación automática por área o cuadrilla |

---

## Modelo de datos (borrador API)

Identificadores en inglés; etiquetas UI es-CO.

```
StaffMember (staff_id, person_id, employment_type, vendor_id?, default_coproperty_id)
StaffAssignment (staff_id, coproperty_id, role_code, supervisor_staff_id?, active)
StaffShift (shift_id, staff_id, coproperty_id, starts_at, ends_at, location_zone?, status)
TimeEntry (entry_id, staff_id, shift_id?, type: clock_in|clock_out|break, at, source, geo?)
WorkTask (task_id, coproperty_id, status, assignee_staff_id?, source_type, source_id?, due_at, …)
TaskActivity (audit trail)
StaffDocument (document_type, storage_ref, expires_at?)
LeaveRequest (vacation|permission, status workflow)
PaySlipArtifact (period, file_ref, imported_from?)
PerformanceReview (cycle_id, staff_id, rubric_scores, status)
StaffKpiSnapshot (period, staff_id, metrics json)
```

Todo con `coproperty_id` en filas operativas para **RLS** multi-tenant.

---

## Fases de entrega

| Fase | Alcance | Valor |
| --- | --- | --- |
| **P1 — Operación** | Staff + roles, turnos, tablero tareas, marcación QR/app, notificaciones, minuta ligada a turno | Sustituye WhatsApp/Excel para cuadrillas |
| **P2 — Expediente** | Documentos RH, permisos/vacaciones, reembolsos, desprendibles manuales | Gobierno y auditoría |
| **P3 — KPIs y evaluación** | Snapshots, rúbricas, ciclos, reportes consejo (agregados, sin datos sensibles) | Diferenciación vs apps solo portería |
| **P4 — Integración nómina + MQTT avanzado** | Export novedades, tareas desde alarmas, geofence opcional | Escala administradoras |

Orden respecto al roadmap general: **P1** después de portería/PQRS base (tareas internas y turnos de vigilancia); **P2–P3** en paralelo a cartera si el comprador es administradora grande.

---

## Competencia (referencia rápida)

| Vendor | Qué hace hoy **[V]** | Hueco GestiaPH |
| --- | --- | --- |
| Edifia | Directorio guardas, minuta, tareas tablero en admin | App colaborador dedicada + marcación + KPI + MQTT |
| SmartPH | Mención nómina en marketing | Profundidad RH + tracking turno |
| Mi Conjunto / Portea | Portería, pánico, rondas | Expediente + evaluación + financiero colaborador |
| SIPHO / Helisa | Nómina/contabilidad pesada | UX móvil operativa unificada |

---

## Riesgos y decisiones

1. **Ley laboral colombiana:** validar con abogado flujos disciplinarios, horas extra, outsourcing vigilancia.
2. **Privacidad:** ubicación y tracking solo con política escrita del conjunto y toggle admin.
3. **No prometer nómina DIAN** sin integración certificada.
4. **Proveedor vs empleado:** no mezclar en mismo flujo de evaluación sin contrato claro.

## Referencias

- [Mercado inicial Colombia](mercado-inicial-colombia.md)
- [Glosario es-CO](glossario-es-co.md)
- [Competencia PH Colombia](competencia-ph-colombia.md)
- [Arquitectura](../architecture/overview.md)

---

---
title: Módulo — Personal y colaboradores del conjunto
status: draft
locale_producto: es-CO
mercado: Colombia
---

# Personal del conjunto — gestión, app, seguimiento y evaluación

Diseño de producto para que GestiaPH administre **todo el personal operativo** de una **copropiedad** (y, en multi-conjunto, de la **empresa administradora** con asignaciones por conjunto). Complementa [mercado-inicial-colombia.md](mercado-inicial-colombia.md) (usuario “empleados del conjunto”) y se conecta con **portería**, **mantenimiento**, **MQTT** y **cartera** del conjunto.

**Límite explícito:** GestiaPH **no sustituye** un software de **nómina electrónica** ni asesoría laboral (CST, seguridad social, PILA). El núcleo ofrece **operación + expediente + trazabilidad + export**; la liquidación legal de nómina puede **causar asiento contable** en el módulo [contabilidad](modulo-contabilidad-dian-niif.md) vía import del proveedor de nómina.

## Convención PT (engenharia) → es-CO (UI)

| Evitar en UI CO | Usar en UI |
| --- | --- |
| Funcionário, RH genérico | **Colaborador** / **empleado del conjunto** |
| Taskboard | **Tablero de tareas** |
| Avaliação | **Evaluación de desempeño** |
| Ponto / batida | **Marcación** / **registro de asistencia** |
| Escala | **Turno** / **programación de turnos** |
| Holerite | **Desprendible de pago** / **comprobante de nómina** |

## Tipos de personal (dominio)

| Tipo | Descripción | Quién contrata (típico CO) | En GestiaPH |
| --- | --- | --- | --- |
| **Empleado directo del conjunto** | Vigilancia, aseo, mantenimiento, administrativo de portería | Copropiedad (administrador PH) | `employment: direct` + `coproperty_id` |
| **Colaborador de empresa administradora** | Mismo rol pero nómina de la administradora | Empresa administradora | `employment: management_company` + asignaciones `coproperty_id` |
| **Personal de proveedor** | Vigilancia outsourcada, jardinería, fumigación | Tercero (NIT proveedor) | `employment: vendor` + `vendor_id`; acceso app **limitado** (tareas/contrato) |

**Roles operativos (catálogo configurable por conjunto):** vigilancia/portería, aseo y aseos, mantenimiento, jardinería, piscina, administrativo de conjunto, jefe de mantenimiento, otros.

## Personas y permisos

| Persona | Necesidad |
| --- | --- |
| **Administrador PH** | CRUD colaboradores, turnos, evaluaciones, reportes, aprobaciones |
| **Supervisor / jefe de área** | Tablero de equipo, asignar tareas, aprobar marcaciones, evaluar |
| **Colaborador** | App: tareas, agenda, marcación, notificaciones, documentos propios, solicitudes |
| **Contador / nómina (externo)** | Export expediente, conceptos, horas; sin acceso a evaluaciones subjetivas si política lo restringe |
| **Portería (turno activo)** | Minuta y visitantes (módulo existente); identidad ligada al mismo `staff_id` |

Un **usuario de login** puede ser colaborador en un conjunto y supervisor en otro (multi-tenant + RBAC por `coproperty_id`).

---

## App colaborador (GestiaPH Staff)

Experiencia móvil (PWA o nativa posterior) distinta del portal residente.

### 1. Tablero de tareas (taskboard)

- Vistas: **Mis tareas**, **Equipo** (solo supervisor), **Kanban** por estado.
- Estados sugeridos (es-CO): *Por hacer · En curso · En revisión · Hecho · Bloqueado*.
- Origen de tarea:
  - Manual (supervisor/admin).
  - **PQRS** / petición interna (ej. daño en zona común).
  - **Orden de mantenimiento** / proveedor.
  - **Checklist de turno** (portería: rondas, cierre de puertas).
  - **MQTT** (evento dispositivo → tarea automática, ej. alarma puerta).
- Campos: título, descripción, prioridad, fecha límite, zona/unidad, adjuntos, etiquetas, responsable, observadores.
- **Trazabilidad:** quién creó, asignó, movió estado, comentarios, fotos antes/después (evidencia).

### 2. Agenda

- Turnos publicados, tareas con hora, recordatorios de capacitación, citas médicas/ARL (solo recordatorio, no clínica).
- Sincronización opcional export **ICS** (v1); CalDAV fase posterior.
- Vista día/semana; zona horaria `America/Bogota`.

### 3. Notificaciones

- Push (FCM/Web Push), in-app, email; opcional WhatsApp para turnos críticos (política conjunto).
- Tipos: nueva tarea, cambio de turno, aprobación/rechazo solicitud, evaluación pendiente, alerta MQTT asignada, recordatorio marcación.
- Preferencias por colaborador (no spamear fuera de turno salvo emergencia).

### 4. Financiero (colaborador) — *no nómina completa*

Lo que sí encaja en GestiaPH sin ser software de nómina:

| Función | Descripción |
| --- | --- |
| **Desprendibles** | PDF/archivo cargado por admin o importado de integración; histórico consultable |
| **Anticipos / préstamos** | Solicitud, flujo aprobación, plan de descuento exportable a nómina externa |
| **Reembolsos de gastos** | Viáticos compras menores mantenimiento; recibo adjunto |
| **Resumen** | Solo lectura: conceptos del periodo (si integración lo provee) |

**Cartera del conjunto** (cuotas copropietarios) es otro módulo; no mezclar saldos de residentes con colaboradores en la misma pantalla.

### 5. RH (expediente digital)

| Bloque | Contenido |
| --- | --- |
| **Datos personales** | Documento CO, contacto, cargo, fecha ingreso, tipo contrato |
| **Documentos** | Contrato, afiliaciones (EPS/ARL/pensión/caja), exámenes, certificados, dotación |
| **Vacaciones y permisos** | Solicitud → aprobación supervisor → registro en expediente (días no liquida nómina) |
| **Capacitación** | Cursos obligatorios (convivencia, seguridad), evidencia de asistencia |
| **Disciplinario** | Llamados de atención con hechos, adjuntos, firma/ack colaborador (trazable) |
| **Evaluación de desempeño** | Ver sección siguiente |

Retención y acceso: **Habeas Data** (política conjunto), mínimo privilegio; logs de quién abrió expediente.

### 6. Seguimiento del colaborador (tracking operativo)

Objetivo: **monitorear cumplimiento operativo**, no vigilancia invasiva por defecto.

| Señal | Uso |
| --- | --- |
| **Marcación** | Entrada/salida y pausas; opción QR en portería o app con geofence del conjunto |
| **Turno planificado vs real** | Alertas retraso, turno sin cierre, horas extra *reportadas* (aprobación supervisor) |
| **Tareas** | SLA, % completadas a tiempo, reincidencia de bloqueos |
| **Minuta de vigilancia** | Entradas ligadas a `staff_id` y turno (paridad Edifia/Portea) |
| **Eventos MQTT** | Accesos, aperturas, alarmas atribuibles a ronda o zona |
| **Ubicación** | **Opt-in** solo durante turno activo y solo si el conjunto activa política; registro en auditoría |

**Evaluación automática (KPIs):** score compuesto configurable por rol (ej. vigilancia: puntualidad marcación 30%, minutas completas 30%, tareas checklist 40%).

### 7. Evaluación de desempeño

- **Ciclos** (trimestral/semestral) definidos por administrador.
- **Rúbricas** por rol (competencias + metas medibles ligadas a KPIs del sistema).
- **Flujo:** autorregistro opcional → supervisor → cierre administrador PH.
- **Feedback 360** solo donde tenga sentido (ej. jefe mantenimiento) y con consentimiento; **no** ratings públicos de vigilancia por residentes (riesgo legal y conflicto).
- Resultado: plan de mejora, capacitación asignada, historial en expediente.

---

## Consola web (administrador / supervisor)

- Directorio de colaboradores y organigrama simple (supervisor → equipo).
- Programación de **turnos** (plantillas semanales, festivos CO).
- Tablero global del conjunto (todas las áreas).
- Reportes: asistencia, horas, tareas, evaluaciones, incidentes, costo hora-hombre vs órdenes mantenimiento.
- Comparativo multi-conjunto para **empresa administradora**.

---

## Integraciones previstas

| Sistema | Propósito |
| --- | --- |
| **Libro contable GestiaPH** | Causación nómina importada, provisiones, servicios |
| **Socio nómina electrónica** (API o archivo) | Envío horas, novedades, import desprendibles — proveedor a definir en CO |
| **MQTT** | `coproperty/{id}/staff/{staff_id}/…` eventos y comandos permitidos |
| **Portería / acceso** | Mismo `staff_id` en minuta, torniquete, citofonía |
| **PQRS / mantenimiento** | Asignación automática por área o cuadrilla |

---

## Modelo de datos (borrador API)

Identificadores en inglés; etiquetas UI es-CO.

```
StaffMember (staff_id, person_id, employment_type, vendor_id?, default_coproperty_id)
StaffAssignment (staff_id, coproperty_id, role_code, supervisor_staff_id?, active)
StaffShift (shift_id, staff_id, coproperty_id, starts_at, ends_at, location_zone?, status)
TimeEntry (entry_id, staff_id, shift_id?, type: clock_in|clock_out|break, at, source, geo?)
WorkTask (task_id, coproperty_id, status, assignee_staff_id?, source_type, source_id?, due_at, …)
TaskActivity (audit trail)
StaffDocument (document_type, storage_ref, expires_at?)
LeaveRequest (vacation|permission, status workflow)
PaySlipArtifact (period, file_ref, imported_from?)
PerformanceReview (cycle_id, staff_id, rubric_scores, status)
StaffKpiSnapshot (period, staff_id, metrics json)
```

Todo con `coproperty_id` en filas operativas para **RLS** multi-tenant.

---

## Fases de entrega

| Fase | Alcance | Valor |
| --- | --- | --- |
| **P1 — Operación** | Staff + roles, turnos, tablero tareas, marcación QR/app, notificaciones, minuta ligada a turno | Sustituye WhatsApp/Excel para cuadrillas |
| **P2 — Expediente** | Documentos RH, permisos/vacaciones, reembolsos, desprendibles manuales | Gobierno y auditoría |
| **P3 — KPIs y evaluación** | Snapshots, rúbricas, ciclos, reportes consejo (agregados, sin datos sensibles) | Diferenciación vs apps solo portería |
| **P4 — Integración nómina + MQTT avanzado** | Export novedades, tareas desde alarmas, geofence opcional | Escala administradoras |

Orden respecto al roadmap general: **P1** después de portería/PQRS base (tareas internas y turnos de vigilancia); **P2–P3** en paralelo a cartera si el comprador es administradora grande.

---

## Competencia (referencia rápida)

| Vendor | Qué hace hoy **[V]** | Hueco GestiaPH |
| --- | --- | --- |
| Edifia | Directorio guardas, minuta, tareas tablero en admin | App colaborador dedicada + marcación + KPI + MQTT |
| SmartPH | Mención nómina en marketing | Profundidad RH + tracking turno |
| Mi Conjunto / Portea | Portería, pánico, rondas | Expediente + evaluación + financiero colaborador |
| SIPHO / Helisa | Nómina/contabilidad pesada | UX móvil operativa unificada |

---

## Riesgos y decisiones

1. **Ley laboral colombiana:** validar con abogado flujos disciplinarios, horas extra, outsourcing vigilancia.
2. **Privacidad:** ubicación y tracking solo con política escrita del conjunto y toggle admin.
3. **No prometer nómina DIAN** sin integración certificada.
4. **Proveedor vs empleado:** no mezclar en mismo flujo de evaluación sin contrato claro.

## Referencias

- [Mercado inicial Colombia](mercado-inicial-colombia.md)
- [Glosario es-CO](glossario-es-co.md)
- [Competencia PH Colombia](competencia-ph-colombia.md)
- [Arquitectura](../architecture/overview.md)