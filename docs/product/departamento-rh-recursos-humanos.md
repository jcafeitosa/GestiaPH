---
title: Departamento — Recursos humanos y talento humano
status: accepted
locale_producto: es-CO
department_id: DPT-05
module_primary: M11
module_interfaces:
  - M3
  - M11
  - RH-EXT-contratistas
profiles: P-ADM, P-COP, P-CAM, P-AUTO, P-OTR
last_updated: 2026-12-08
---

# RH / Talento humano — alcance completo departamental

Departamento **DPT-05** unifica todo lo que hoy cubre [modulo-personal-colaboradores.md](modulo-personal-colaboradores.md) y extiende a **empresa administradora** (equipo central + asignación por conjunto). Debate: [debate-chro.md](../programa/debates/debate-chro.md) · [detalle es-CO](../programa/debates/debate-chro-detalle-es-co.md).

## Perfiles CHRO (cruce DPT-05)

| Perfil | Rol sistema (borrador) | Ámbito | Misión en DPT-05 |
| --- | --- | --- | --- |
| **P-ADM** | `admin_ph` | Una `coproperty_id` | CRUD colaboradores, turnos, evaluaciones, reportes |
| **P-COP** | `hr_coordinator` / `director` + scope RH | Portfolio administradora | Asignación multi-sede, KPIs comparativos, políticas RH grupo |
| **P-CAM** | `porteria` / `staff` | App Campo | Marcación, tareas, minuta (portería), órdenes M11 |

**Copropietario / consejo:** no es perfil DPT-05; solo reportes **agregados** (cobertura turnos, incidentes operativos) sin expediente individual.

## Matriz funcional — DPT-05 × perfil

Leyenda: **C** crear, **R** leer, **U** actualizar, **D** inactivar, **—** sin acceso, **(A)** solo agregado anonimizado.

| Función (es-CO) | P-ADM | P-COP | P-CAM | Datos / shell |
| --- | --- | --- | --- | --- |
| Directorio colaboradores | CRUD | RU (asignación sede) | R (propio) | DB-B |
| Expediente laboral | CRUD | R (disciplinario restringible) | R (propio) | DB-B |
| Programación turnos | CRUD | RU portfolio | R (propios) | DB-B `StaffShift` |
| Marcación / asistencia | RU aprobar | R portfolio | CU (propio check-in) | DB-B `TimeEntry` |
| Tablero de tareas | CRUD | R | CU (asignadas) | DB-B `WorkTask` |
| Evaluación desempeño | CRUD ciclos | R agregados | R (propia publicada) | DB-B |
| Vacaciones / permisos | Aprobar | R portfolio | C solicitud | DB-B |
| Minuta vigilancia | R | R (A) | C (portería, turno activo) | DB-B + M3 |
| Órdenes M11 | Asignar | R | CU | DB-B |
| Personal proveedor | CRUD vínculo | R | Tareas limitadas | DB-B + `vendor_id` |
| Export novedades nómina | C export | C export por NIT empleador | — | DB-B → archivo |
| Import desprendibles | C | R | R (propio) | DB-F |
| Reconciliación horas vs nómina | R | R | — | DB-F |
| Config. GPS / geofence | U política conjunto | U plantilla grupo | Opt-in colaborador | DB-B + auditoría |
| KPIs dashboard RH | R | R portfolio | — (opcional «mis métricas») | DB-B / DB-F vistas |

## Alcance por perfil (resumen capacidades)

| Capacidad | P-ADM (multi-conjunto) | P-COP / P-AUTO |
| --- | --- | --- |
| Directorio colaboradores | Empresa + por `coproperty_id` | Solo conjunto |
| Organigrama | Por departamento DPT-* | Simplificado |
| Requisición / vacante | Plantilla; aprobación gerencia | Opcional |
| Selección | Checklist documentos; sin ATS enterprise | Básico |
| Contratación | Tipo empleo directo / administradora / proveedor | Igual |
| Expediente digital | ● | ● |
| Turnos y marcación | ● multi-sede | ● |
| Tablero tareas / órdenes | ● + enlace PQRS/M11 | ● |
| Evaluación desempeño | ● | ● |
| Capacitación (U42) | Microlearning + evidencia | ● |
| Permisos / vacaciones | Flujo aprobación | ● |
| Incidentes laborales | Enlace M22 expediente | ● |
| Financiero colaborador | Anticipos, reembolsos; **no** PILA | ● |
| Export nómina | CSV/API a software nómina externo | ● |
| Reportes RH | Asistencia, horas, costo vs órdenes | ● |

## Estructura organizacional (configurable)

Áreas típicas es-CO en PH:

- Vigilancia y portería (enlace **DPT-07**)
- Aseo y servicios
- Mantenimiento (**DPT-09**)
- Administrativo conjunto
- Talento humano (solo P-ADM central)

## App y superficies

- **App Campo** + shell staff ([apps móviles](modulo-apps-moviles-nativas.md)).
- Web **/admin** → menú **Talento humano** (no «RH» genérico en UI).

## Integraciones departamentales

| Departamento | Enlace |
| --- | --- |
| Jurídico DPT-06 | Expediente laboral M22 |
| Financiero DPT-03 | Causación horas extras (manual fase 1) |
| Seguridad DPT-08 | Minuta e incidentes M21 |
| Contabilidad DPT-04 | Asientos import nómina |

## KPIs — shell DB-B (operación diaria)

Período por defecto **mes corrido**, TZ `America/Bogota`. Widgets en shells M14 según gate **G-RH-EVAL**.

| ID | KPI (es-CO) | Fórmula / definición | Meta demo | Perfil principal |
| --- | --- | --- | --- | --- |
| **KPI-RH-B01** | Cobertura de turnos | Turnos con `clock_in` / turnos programados | ≥ 95 % | P-ADM, P-COP |
| **KPI-RH-B02** | Puntualidad marcación | `clock_in` ≤ 15 min después de `starts_at` | ≥ 85 % | P-ADM |
| **KPI-RH-B03** | Tareas completadas a tiempo | `done_at` ≤ `due_at` | ≥ 80 % | P-ADM, P-CAM |
| **KPI-RH-B04** | Órdenes M11 cerradas en SLA | Cierre ≤ SLA área | ≥ 75 % | P-ADM |
| **KPI-RH-B05** | Minutas completas por turno | Checklist obligatorio / turno | ≥ 90 % vigilancia | P-ADM |
| **KPI-RH-B06** | PQRS con asignación staff | PQRS operativos con `assignee_staff_id` | 100 % cola activa | P-ADM |
| **KPI-RH-B07** | Evaluaciones pendientes cierre | Ciclo abierto > plazo | < 10 % colaboradores | P-ADM |
| **KPI-RH-B08** | Incidentes turno sin cierre | Turno `open` > 12 h sin `clock_out` | < 5 % | P-ADM, P-COP |
| **KPI-RH-B09** | Uso App Campo staff | ≥1 `TimeEntry` / semana (activos) | ≥ 70 % planta | P-COP |
| **KPI-RH-B10** | Solicitudes permiso en trámite | `LeaveRequest` pending > 7 días | < 15 % | P-ADM |
| **KPI-RH-B11** | Huecos de marcación abiertos | `AttendanceException` tipo missing sin cierre | < 5 % turnos | P-ADM — **M39** |
| **KPI-RH-B12** | Horas extra sin pre-aprobación | Minutos HE en borrador / minutos HE detectados | < 10 % | P-ADM — **M39** + M36 |

## KPIs — shell DB-F (cierre operativo-financiero RH)

Sin PILA: export, import desprendibles, reembolsos.

| ID | KPI (es-CO) | Fórmula / definición | Meta demo | Perfil principal |
| --- | --- | --- | --- | --- |
| **KPI-RH-F01** | Novedades exportadas a tiempo | Export antes de corte nómina | 100 % período | P-ADM, P-COP |
| **KPI-RH-F02** | Reconciliación horas vs desprendible | \|horas export − horas desprendible\| / horas export | < 3 % colaboradores | P-COP, contador |
| **KPI-RH-F03** | Desprendibles importados | `PaySlipArtifact` / períodos cerrados | 100 % planta | P-ADM |
| **KPI-RH-F04** | Reembolsos staff pendientes | `expense_reimbursement` open > 30 días | < 10 % | P-ADM |
| **KPI-RH-F05** | Anticipos sin plan descuento | Anticipos aprobados sin schedule | 0 | P-ADM |
| **KPI-RH-F06** | Lote export con error validación | Filas rechazadas pre-validación | < 2 % | P-COP |
| **KPI-RH-F07** | Costo hora-hombre vs órdenes M11 | Agregado contable (post-import M13) | Tendencia estable | P-COP, contador |
| **KPI-RH-F08** | Minutos extraordinarios referenciales | Σ HE aprobadas periodo (M39 ledger) | Control consejo | P-COP — **M39** |

## Trazabilidad GPS y check-in (Habeas Data)

Alineado Ley **1581** — **sin asesoría vinculante**. Gate **G-DPA-GEO** (default **off** por tenant).

| Principio | Implementación producto |
| --- | --- |
| **Consentimiento** | Toggle opt-in por colaborador (`consent_geo_at`, versión política) |
| **Finalidad** | Marcación y presencia en conjunto durante **turno activo** |
| **Minimización** | Sin tracking en background; sin polilínea continua en GA |
| **Geofence** | Solo con política conjunto + consentimiento |
| **QR portería** | Alternativa preferida MVP |
| **Auditoría** | Log `geo_access`; retención según política conjunto |

**Copy UI (es-CO):** *«La ubicación solo se usa si usted acepta y tiene turno activo, según la política de su empleador.»*

## Gates

| Gate | Alcance |
| --- | --- |
| **G-RH-LABORAL** | Copy UI y exportes sin prometer nómina/PILA sustituta |
| **G-RH-EVAL** | Copy comercial «evaluación desempeño» (P3) |
| **G-RH-PAYROLL-EXPORT** | Integración/export nómina partner CO |
| **G-DPA-GEO** | Geofence/GPS laboral — consentimiento y política |
| **G-RH-TIME-ENGINE** | Motor CST / Ley 2101 en **M39** |
| **G-DPA-BIO-STAFF** | Biometría colaborador en reloj checador |

## Límites PILA y nómina (debate-chro R5 / R6)

GestiaPH **no** liquida nómina ni presenta **PILA** ante operadores autorizados. UI es-CO obligatoria (ej.): «Exporte para su software de nómina o asesor contable». Paridad competidor **iHabitar Staff** en operación día a día; cumplimiento laboral fiscal queda en sistema externo o contador del cliente.

| Permitido | No permitido en marketing |
| --- | --- |
| Export CSV/API a Helisa, nómina local, etc. | «Nómina integrada completa» sin PT/ERP |
| Marcación, turnos, evidencia capacitación | Sustituto asesoría laboral |

## Fases

| Fase | Entregable |
| --- | --- |
| P1 | Colaboradores + turnos + tareas (M11 actual) |
| P2 | Expediente + evaluación + capacitación |
| P3 | Requisiciones + export nómina + reportes consolidado P-ADM |

Spec detallada operativa: [modulo-personal-colaboradores.md](modulo-personal-colaboradores.md). **Asistencia y reloj checador (paridad GeoVictoria/Buk):** [M39](modulo-control-asistencia-ponto-colombia.md). **Export nómina (GAP-10):** [export-novedades-pila-nomina-colombia.md](export-novedades-pila-nomina-colombia.md) + [plantilla CSV](templates/export-novedades-nomina-gestiaph-v1.csv). Menú consola: **«Talento humano»** (DPT-05); subconjunto **«Proveedores de personal»** (RH-EXT); enlace **Portería** (M3) para minutas vigilancia.

---

---
title: Departamento — Recursos Humanos (DPT-05)
status: draft
locale_producto: es-CO
mercado: Colombia
department_id: DPT-05
module_primary: M11
module_interfaces:
  - M3
  - M11
  - RH-EXT-contratistas
last_updated: 2026-12-08
---

# DPT-05 — Recursos Humanos y talento humano

Departamento lógico del modelo de cliente GestiaPH para **talento humano de la empresa administradora** y **empleados operativos del conjunto** (portería, aseo, mantenimiento). Alineado a [mercado-inicial-colombia.md](mercado-inicial-colombia.md) y debate [debate-chro.md](../programa/debates/debate-chro.md).

**Límite:** GestiaPH **no** liquida nómina ni presenta **PILA**. Gestiona operación, expediente, turnos, evaluación operativa y **export** hacia proveedor de nómina.

## Perfiles de cliente (cruce DPT-05)

Referencias canónicas (programa): **P-ADM**, **P-COP**, **P-CAM** en `modelo-departamentos-perfil-cliente.md` (CEO). Definición operativa CHRO:

| Perfil | Rol sistema (borrador) | Ámbito | Misión en DPT-05 |
| --- | --- | --- | --- |
| **P-ADM** | `admin_ph` | Una `coproperty_id` | CRUD colaboradores del conjunto, turnos, evaluaciones, reportes |
| **P-COP** | `hr_coordinator` / `director` + scope RH | Portfolio administradora | Asignación multi-sede, comparativo KPIs, políticas RH grupo |
| **P-CAM** | `porteria` / `staff` | App Campo | Ejecución: marcación, tareas, minuta (portería), órdenes M11 |

**Copropietario / consejo:** no es perfil DPT-05; solo reportes **agregados** (cobertura turnos, incidentes operativos) sin expediente individual.

## Matriz funcional — DPT-05 × perfil

Leyenda: **C** crear, **R** leer, **U** actualizar, **D** inactivar, **—** sin acceso, **(A)** solo agregado anonimizado.

| Función (es-CO) | P-ADM | P-COP | P-CAM | Datos / shell |
| --- | --- | --- | --- | --- |
| Directorio colaboradores | CRUD | RU (asignación sede) | R (propio) | DB-A + DB-B |
| Expediente laboral (documentos, disciplinario) | CRUD | R (sin disciplinario fino si política restringe) | R (propio, no disciplinario ajeno) | DB-B |
| Programación turnos | CRUD | RU portfolio | R (propios) | DB-B `StaffShift` |
| Marcación / asistencia | RU aprobar | R portfolio | CU (propio check-in) | DB-B `TimeEntry` |
| Tablero de tareas | CRUD | R | CU (asignadas) | DB-B `WorkTask` |
| Evaluación desempeño | CRUD ciclos | R agregados | R (propia cuando publicada) | DB-B |
| Vacaciones / permisos (operativo) | Aprobar | R portfolio | C solicitud | DB-B |
| Minuta vigilancia | R | R (A) | C (portería, turno activo) | DB-B + DB-C eventos |
| Órdenes mantenimiento M11 | Asignar | R | CU | DB-B |
| Personal proveedor (contratista) | CRUD vínculo | R | Tareas limitadas | DB-B + vendor |
| Export novedades nómina | C export | C export por NIT empleador | — | DB-B → archivo |
| Import desprendibles | C | R | R (propio) | DB-F artefacto |
| Reconciliación horas vs nómina | R | R | — | DB-F |
| Config. GPS / geofence turno | U política conjunto | U plantilla grupo | Opt-in colaborador | DB-B + auditoría |
| KPIs dashboard RH | R | R portfolio | — (solo «mis métricas» opcional) | DB-B / DB-F vistas |

## KPIs — shell DB-B (operación diaria)

Métricas para widgets **Administrador PH** y **Director** (portfolio). Cálculo en `StaffKpiSnapshot` y vistas agregadas; período por defecto **mes corrido**, TZ `America/Bogota`.

| ID | KPI (es-CO) | Fórmula / definición | Meta demo | Perfil principal |
| --- | --- | --- | --- | --- |
| **KPI-RH-B01** | Cobertura de turnos | Turnos con `clock_in` / turnos programados | ≥ 95 % | P-ADM, P-COP |
| **KPI-RH-B02** | Puntualidad marcación | `clock_in` ≤ 15 min después de `starts_at` | ≥ 85 % | P-ADM |
| **KPI-RH-B03** | Tareas completadas a tiempo | `done_at` ≤ `due_at` | ≥ 80 % | P-ADM, P-CAM |
| **KPI-RH-B04** | Órdenes M11 cerradas en SLA | Cierre ≤ SLA área | ≥ 75 % | P-ADM |
| **KPI-RH-B05** | Minutas completas por turno | Entradas obligatorias checklist / turno | ≥ 90 % vigilancia | P-ADM |
| **KPI-RH-B06** | PQRS con asignación staff | PQRS operativos con `assignee_staff_id` | 100 % en cola activa | P-ADM |
| **KPI-RH-B07** | Evaluaciones pendientes cierre | Ciclo abierto > plazo configurado | < 10 % colaboradores | P-ADM |
| **KPI-RH-B08** | Incidentes turno sin cierre | Turno `open` > 12 h sin `clock_out` | < 5 % | P-ADM, P-COP |
| **KPI-RH-B09** | Uso App Campo staff | Colaboradores con ≥1 `TimeEntry` / semana activos | ≥ 70 % planta | P-COP |
| **KPI-RH-B10** | Solicitudes permiso en trámite | `LeaveRequest` pending > 7 días | < 15 % | P-ADM |

**Eventos DB-B relacionados:** `workforce.shift.published`, `workforce.time.recorded`, `work_task.completed`, `pqrs.assigned_staff` (nombres inglés en API).

## KPIs — shell DB-F (transferencia y cierre)

Métricas de **cierre operativo-financiero RH** (no PILA): export nómina, import desprendibles, reembolsos conciliados.

| ID | KPI (es-CO) | Fórmula / definición | Meta demo | Perfil principal |
| --- | --- | --- | --- | --- |
| **KPI-RH-F01** | Novedades exportadas a tiempo | Export generado antes de corte nómina | 100 % por período | P-ADM, P-COP |
| **KPI-RH-F02** | Reconciliación horas vs desprendible | \|horas exportadas − horas desprendible\| / horas exportadas | < 3 % colaboradores | P-COP, contador |
| **KPI-RH-F03** | Desprendibles importados | Períodos con `PaySlipArtifact` / períodos cerrados | 100 % planta | P-ADM |
| **KPI-RH-F04** | Reembolsos staff pendientes cierre | `expense_reimbursement` open > 30 días | < 10 % | P-ADM |
| **KPI-RH-F05** | Anticipos sin plan descuento | Anticipos aprobados sin schedule | 0 | P-ADM |
| **KPI-RH-F06** | Lote export con error validación | Filas rechazadas en pre-validación export | < 2 % | P-COP |
| **KPI-RH-F07** | Costo hora-hombre vs órdenes M11 | Agregado contable (post-import M13) | Tendencia estable | P-COP, contador |

## Trazabilidad GPS y check-in (Habeas Data)

Alineado a Ley **1581** y debate legal — **sin asesoría vinculante**.

| Principio | Implementación producto |
| --- | --- |
| **Consentimiento** | Toggle **opt-in** por colaborador; copia de autorización registrada (`consent_geo_at`, versión política) |
| **Finalidad** | Solo **marcación** y verificación presencia en conjunto durante **turno activo** |
| **Minimización** | Sin tracking en background; sin histórico de ruta continua en GA |
| **Geofence** | Solo si administrador activa política + consentimiento; radio configurable |
| **QR portería** | Alternativa sin GPS (preferida MVP) |
| **Auditoría** | Log `geo_access` y accesos a coordenadas; retención acorde política conjunto |
| **Derechos titular** | Solicitud corrección/supresión vía administrador; export expediente |

**Copy UI (es-CO):** *«La ubicación solo se usa si usted acepta y tiene turno activo, según la política de su empleador.»*

**Gate programa propuesto:** **G-DPA-GEO** (default **off** por tenant).

## Organización del departamento en consola web

- Menú **«Talento humano»** (DPT-05): directorio, turnos, tablero, evaluaciones, reportes, export nómina.
- Subconjunto **«Proveedores de personal»** para RH-EXT contratistas.
- Enlace a **Portería** (M3) para minutas del turno vigilancia.

## Referencias

- [Módulo personal y colaboradores](modulo-personal-colaboradores.md)
- [Debate CHRO](../programa/debates/debate-chro.md)
- [Catálogo módulos M11](../programa/catalogo-modulos.md) *(sincronizar desde main/CPO)*
- [Glosario es-CO](glossario-es-co.md)

---

---
title: Departamento — Recursos Humanos (DPT-05)
status: draft
locale_producto: es-CO
mercado: Colombia
department_id: DPT-05
module_primary: M11
module_interfaces:
  - M3
  - M11
  - RH-EXT-contratistas
last_updated: 2026-12-08
---

# DPT-05 — Recursos Humanos y talento humano

Departamento lógico del modelo de cliente GestiaPH para **talento humano de la empresa administradora** y **empleados operativos del conjunto** (portería, aseo, mantenimiento). Alineado a [mercado-inicial-colombia.md](mercado-inicial-colombia.md) y debate [debate-chro.md](../programa/debates/debate-chro.md).

**Límite:** GestiaPH **no** liquida nómina ni presenta **PILA**. Gestiona operación, expediente, turnos, evaluación operativa y **export** hacia proveedor de nómina.

## Perfiles de cliente (cruce DPT-05)

Referencias canónicas (programa): **P-ADM**, **P-COP**, **P-CAM** en `modelo-departamentos-perfil-cliente.md` (CEO). Definición operativa CHRO:

| Perfil | Rol sistema (borrador) | Ámbito | Misión en DPT-05 |
| --- | --- | --- | --- |
| **P-ADM** | `admin_ph` | Una `coproperty_id` | CRUD colaboradores del conjunto, turnos, evaluaciones, reportes |
| **P-COP** | `hr_coordinator` / `director` + scope RH | Portfolio administradora | Asignación multi-sede, comparativo KPIs, políticas RH grupo |
| **P-CAM** | `porteria` / `staff` | App Campo | Ejecución: marcación, tareas, minuta (portería), órdenes M11 |

**Copropietario / consejo:** no es perfil DPT-05; solo reportes **agregados** (cobertura turnos, incidentes operativos) sin expediente individual.

## Matriz funcional — DPT-05 × perfil

Leyenda: **C** crear, **R** leer, **U** actualizar, **D** inactivar, **—** sin acceso, **(A)** solo agregado anonimizado.

| Función (es-CO) | P-ADM | P-COP | P-CAM | Datos / shell |
| --- | --- | --- | --- | --- |
| Directorio colaboradores | CRUD | RU (asignación sede) | R (propio) | DB-A + DB-B |
| Expediente laboral (documentos, disciplinario) | CRUD | R (sin disciplinario fino si política restringe) | R (propio, no disciplinario ajeno) | DB-B |
| Programación turnos | CRUD | RU portfolio | R (propios) | DB-B `StaffShift` |
| Marcación / asistencia | RU aprobar | R portfolio | CU (propio check-in) | DB-B `TimeEntry` |
| Tablero de tareas | CRUD | R | CU (asignadas) | DB-B `WorkTask` |
| Evaluación desempeño | CRUD ciclos | R agregados | R (propia cuando publicada) | DB-B |
| Vacaciones / permisos (operativo) | Aprobar | R portfolio | C solicitud | DB-B |
| Minuta vigilancia | R | R (A) | C (portería, turno activo) | DB-B + DB-C eventos |
| Órdenes mantenimiento M11 | Asignar | R | CU | DB-B |
| Personal proveedor (contratista) | CRUD vínculo | R | Tareas limitadas | DB-B + vendor |
| Export novedades nómina | C export | C export por NIT empleador | — | DB-B → archivo |
| Import desprendibles | C | R | R (propio) | DB-F artefacto |
| Reconciliación horas vs nómina | R | R | — | DB-F |
| Config. GPS / geofence turno | U política conjunto | U plantilla grupo | Opt-in colaborador | DB-B + auditoría |
| KPIs dashboard RH | R | R portfolio | — (solo «mis métricas» opcional) | DB-B / DB-F vistas |

## KPIs — shell DB-B (operación diaria)

Métricas para widgets **Administrador PH** y **Director** (portfolio). Cálculo en `StaffKpiSnapshot` y vistas agregadas; período por defecto **mes corrido**, TZ `America/Bogota`.

| ID | KPI (es-CO) | Fórmula / definición | Meta demo | Perfil principal |
| --- | --- | --- | --- | --- |
| **KPI-RH-B01** | Cobertura de turnos | Turnos con `clock_in` / turnos programados | ≥ 95 % | P-ADM, P-COP |
| **KPI-RH-B02** | Puntualidad marcación | `clock_in` ≤ 15 min después de `starts_at` | ≥ 85 % | P-ADM |
| **KPI-RH-B03** | Tareas completadas a tiempo | `done_at` ≤ `due_at` | ≥ 80 % | P-ADM, P-CAM |
| **KPI-RH-B04** | Órdenes M11 cerradas en SLA | Cierre ≤ SLA área | ≥ 75 % | P-ADM |
| **KPI-RH-B05** | Minutas completas por turno | Entradas obligatorias checklist / turno | ≥ 90 % vigilancia | P-ADM |
| **KPI-RH-B06** | PQRS con asignación staff | PQRS operativos con `assignee_staff_id` | 100 % en cola activa | P-ADM |
| **KPI-RH-B07** | Evaluaciones pendientes cierre | Ciclo abierto > plazo configurado | < 10 % colaboradores | P-ADM |
| **KPI-RH-B08** | Incidentes turno sin cierre | Turno `open` > 12 h sin `clock_out` | < 5 % | P-ADM, P-COP |
| **KPI-RH-B09** | Uso App Campo staff | Colaboradores con ≥1 `TimeEntry` / semana activos | ≥ 70 % planta | P-COP |
| **KPI-RH-B10** | Solicitudes permiso en trámite | `LeaveRequest` pending > 7 días | < 15 % | P-ADM |

**Eventos DB-B relacionados:** `workforce.shift.published`, `workforce.time.recorded`, `work_task.completed`, `pqrs.assigned_staff` (nombres inglés en API).

## KPIs — shell DB-F (transferencia y cierre)

Métricas de **cierre operativo-financiero RH** (no PILA): export nómina, import desprendibles, reembolsos conciliados.

| ID | KPI (es-CO) | Fórmula / definición | Meta demo | Perfil principal |
| --- | --- | --- | --- | --- |
| **KPI-RH-F01** | Novedades exportadas a tiempo | Export generado antes de corte nómina | 100 % por período | P-ADM, P-COP |
| **KPI-RH-F02** | Reconciliación horas vs desprendible | \|horas exportadas − horas desprendible\| / horas exportadas | < 3 % colaboradores | P-COP, contador |
| **KPI-RH-F03** | Desprendibles importados | Períodos con `PaySlipArtifact` / períodos cerrados | 100 % planta | P-ADM |
| **KPI-RH-F04** | Reembolsos staff pendientes cierre | `expense_reimbursement` open > 30 días | < 10 % | P-ADM |
| **KPI-RH-F05** | Anticipos sin plan descuento | Anticipos aprobados sin schedule | 0 | P-ADM |
| **KPI-RH-F06** | Lote export con error validación | Filas rechazadas en pre-validación export | < 2 % | P-COP |
| **KPI-RH-F07** | Costo hora-hombre vs órdenes M11 | Agregado contable (post-import M13) | Tendencia estable | P-COP, contador |

## Trazabilidad GPS y check-in (Habeas Data)

Alineado a Ley **1581** y debate legal — **sin asesoría vinculante**.

| Principio | Implementación producto |
| --- | --- |
| **Consentimiento** | Toggle **opt-in** por colaborador; copia de autorización registrada (`consent_geo_at`, versión política) |
| **Finalidad** | Solo **marcación** y verificación presencia en conjunto durante **turno activo** |
| **Minimización** | Sin tracking en background; sin histórico de ruta continua en GA |
| **Geofence** | Solo si administrador activa política + consentimiento; radio configurable |
| **QR portería** | Alternativa sin GPS (preferida MVP) |
| **Auditoría** | Log `geo_access` y accesos a coordenadas; retención acorde política conjunto |
| **Derechos titular** | Solicitud corrección/supresión vía administrador; export expediente |

**Copy UI (es-CO):** *«La ubicación solo se usa si usted acepta y tiene turno activo, según la política de su empleador.»*

**Gate programa propuesto:** **G-DPA-GEO** (default **off** por tenant).

## Organización del departamento en consola web

- Menú **«Talento humano»** (DPT-05): directorio, turnos, tablero, evaluaciones, reportes, export nómina.
- Subconjunto **«Proveedores de personal»** para RH-EXT contratistas.
- Enlace a **Portería** (M3) para minutas del turno vigilancia.

## Referencias

- [Módulo personal y colaboradores](modulo-personal-colaboradores.md)
- [Debate CHRO](../programa/debates/debate-chro.md)
- [Catálogo módulos M11](../programa/catalogo-modulos.md) *(sincronizar desde main/CPO)*
- [Glosario es-CO](glossario-es-co.md)