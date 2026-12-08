---
title: Módulo — Rendición de cuentas y licitaciones
status: accepted
locale_producto: es-CO
module_id: M32
department_ids: DPT-19, DPT-10, DPT-04, DPT-12
capa: B
prioridad_demo: P2
profiles: P-ADM, P-COP, P-AUTO, P-CON, P-RES
---

# Rendición de cuentas rigurosa y compras competitivas (M32)

GestiaPH unifica **transparencia financiera periódica** («prestación de cuentas» / **rendición de cuentas** ante consejo, asamblea y residentes) con **procesos formales de cotización y licitación** para gastos del conjunto. Opera sobre el libro **M13** y el directorio **M24** sin duplicar contabilidad.

> **Cumplimiento:** Ley 675/2001 exige informes de gestión y aprobación de cuentas en asamblea; el **reglamento de propiedad horizontal** y actas pueden fijar umbrales de contratación. GestiaPH ofrece **plantillas, trazabilidad y aprobaciones configurables** — no sustituye dictamen legal ni revisor fiscal.

## Personas

| Persona | Uso |
| --- | --- |
| Administrador PH (L2) | Abre periodo rendición, adjunta soportes, publica borrador |
| Contador (P-CON) | Certifica saldos, conciliación, anexos NIIF; firma bloque contable |
| Consejo (DB-D) | Revisa rendición intertrimestral; aprueba licitaciones según umbral |
| Asamblea (M10) | Vota aprobación de cuentas; acta enlaza paquete M32 |
| Director administradora (L1) | Consolida rendición portfolio (KPI transparencia, SLA publicación); emite **prestación ante conjunto** (Parte C) |
| Residente (L3) | Consulta **portal transparencia** del conjunto (nivel configurado por consejo) |
| Consejo (rendición admin) | Revisa **Parte C** prestación de la administradora (DB-D) |
| Proveedor (M24) | Envía cotización en proceso licitación (invitación segura) |

## Parte A — Rendición de cuentas

### A.1 Periodos y estados

| Estado rendición | Significado |
| --- | --- |
| `borrador` | Armado interno admin + contador |
| `pendiente_consejo` | En revisión DB-D |
| `pendiente_asamblea` | Listo para orden del día M10 |
| `aprobada` | Acta asamblea vinculada; periodo cerrado a público |
| `observada` | Consejo/asamblea devuelve correcciones; historial versiones |

Periodos típicos: **mensual** (consejo), **trimestral** (publicación residentes opcional), **anual** (asamblea obligatoria Ley 675).

### A.2 Paquete de rendición (checklist)

Cada rendición compone automáticamente y permite edición controlada:

| Bloque | Fuente GestiaPH | Adjunto manual |
| --- | --- | --- |
| **Resumen ejecutivo** | Narrativa admin | — |
| **Ingresos y recaudo** | M8, M9, Wompi settlements | Extracto banco firmado |
| **Egresos por rubro** | M13 mayor + etiquetas presupuesto | Facturas clave |
| **Presupuesto vs ejecución** | M13 presupuesto | — |
| **Cartera y mora** | M8 edades | — |
| **CxP y proveedores** | M13, M24 | — |
| **Obras y CAPEX** | M23, órdenes M11 | Actas obra |
| **PQRS y servicio** | M5 métricas SLA | — |
| **Seguros y siniestros** | M26 | — |
| **Estados NIIF** | M13 «paquete asamblea» | Bloque firmas contador |

**Hash del PDF final** y **versionado** inmutable en auditoría **M34**.

### A.3 Conciliación y prueba de caja

- Importación extracto bancario (CSV/OFX roadmap).
- Matriz: saldo libro vs banco; partidas conciliatorias pendientes.
- **Semáforo:** verde = sin diferencias materiales; amarillo = observación consejo; rojo = bloquea publicación hasta resolución (configurable).

### A.4 Portal transparencia (L3)

Matriz publicación por estado y nivel: [matriz-portal-transparencia-m32.md](matriz-portal-transparencia-m32.md) (**G-ACCOUNTABILITY** / R32).

Configurable por conjunto (consejo aprueba política):

| Nivel | Contenido visible residente |
| --- | --- |
| **Mínimo** | Resumen egresos por rubro + rendición anual aprobada |
| **Estándar** | + presupuesto anual + actas asamblea |
| **Ampliado** | + licitaciones adjudicadas + contratos marco (redacción sensible enmascarada) |

Sin exponer: nómina por empleado, datos personales de morosos, expedientes jurídicos activos.

Plantillas y umbrales: [plantillas-rendicion-m32.md](plantillas-rendicion-m32.md).

### A.5 Enlaces gobierno

- **M10 asamblea:** punto del día «Aprobación de cuentas» → voto registra enlace a rendición `aprobada`.
- **M31 traspaso:** rendición de corte obligatoria en checklist cierre administradora saliente.
- **Parte C:** prestación periódica **administradora → consejo/asamblea** (honorarios, SLA, alcance) — publicación opcional en portal L3 nivel `ampliado`.

## Parte C — Prestación de la administradora ante el conjunto

Cuando el conjunto tiene **administradora activa** (`management_company_id`), además de la rendición **de gastos del PH** (Parte A) el consejo puede recibir **prestación de cuentas de la empresa administradora** (contrato de gestión, honorarios, SLAs).

### C.1 Periodos y estados

Mismos estados que Parte A (`borrador` … `aprobada`). Periodo típico: **trimestral** (consejo) y **anual** (asamblea si reglamento).

### C.2 Paquete prestación

| Bloque | Fuente |
| --- | --- |
| Cumplimiento contractural | M22 contrato gestión + checklist |
| Honorarios y cargos al conjunto | M8 → M13 |
| Dotación / personal sede | M11, M24 |
| SLAs operativos | M14 widgets COO [§7bis](../programa/modelo-clientes-dashboards-integrados.md) |
| Mesa SAC-L1 (resumen) | M33 |

Matriz publicación: [matriz-portal-transparencia-administradora-l2.md](matriz-portal-transparencia-administradora-l2.md). Plantillas **T-C-TRI**, **T-C-ANU**: [plantillas-rendicion-m32.md](plantillas-rendicion-m32.md).

### C.3 Aprobación y firma

1. Director L1 o admin PH envía a **DB-D**.
2. Consejo vota aprobación / observación (**M36** `DUAL` admin + presidente consejo).
3. Si reglamento exige, punto en **M10** asamblea.
4. Opcional L3: extracto en portal `ampliado` (honorarios agregados + PDF aprobado).

### C.4 Sin administradora

Conjunto **autogestionado** (P-COP sin L1): Parte C oculta; solo Parte A hacia residentes.

## Parte B — Licitaciones y cotizaciones

### B.1 Cuándo licitar

Umbrales por **coproperty** (COP), categoría de gasto y tipo de contrato:

| Regla ejemplo | Aprobador |
| --- | --- |
| &lt; UM_MENOR | Solo admin PH |
| UM_MENOR – UM_LICITACION | Mínimo 3 cotizaciones comparadas |
| ≥ UM_LICITACION o obra estructural | Proceso licitación formal + consejo/asamblea según reglamento |

Plantillas CEO default; editable con acta consejo.

### B.2 Tipos de proceso

| Tipo | Uso |
| --- | --- |
| **Cotización abierta** | Invitación a proveedores categoría M24 |
| **Cotización restringida** | Lista corta preaprobada |
| **Licitación pública digital** | Plazo, Q&A, cierre automático |
| **Subasta inversa** (roadmap) | Suministros commodities |

### B.3 Flujo estados

`borrador` → `publicada` → `recepcion_cotizaciones` → `evaluacion` → `adjudicacion_pendiente` → `adjudicada` | `desierta` | `anulada`

- **Sobre cerrado digital:** ofertas ocultas hasta `fecha_cierre`; timestamp y usuario que abre sobre auditado.
- **Modo transparente:** cotizaciones visibles para consejo en tiempo real (flag por proceso).

### B.4 Matriz comparativa

Criterios ponderados (plantilla):

| Criterio | Peso % default |
| --- | --- |
| Precio total | 40 |
| Plazo / SLA | 20 |
| Experiencia / evaluación M24 | 15 |
| Garantías / póliza M26 | 15 |
| Sostenibilidad / especificación técnica | 10 |

Puntuación automática + comentario evaluador; **conflicto de interés** declarado antes de votar (M34).

### B.5 Post-adjudicación

- Genera **orden de compra / contrato** en M24.
- Borrador causación M13 al recibir factura.
- Publicación resumen en portal transparencia (si política lo exige).

## Superficies

| Shell | Funciones |
| --- | --- |
| **DB-B** `/admin` | CRUD rendición, licitaciones, invitaciones proveedor |
| **DB-C** `/contador` | Certificación contable, conciliación |
| **DB-D** `/consejo` | Aprobaciones rendición A y **C**, licitaciones, sobres |
| **DB-A** `/director` | KPI % conjuntos con rendición al día; cola prestaciones C pendientes; licitaciones críticas |
| **DB-E** App Residente | Portal transparencia conjunto (`/transparencia`); extracto admin si `ampliado` |
| **DB-0** `/platform` | Solo métricas agregadas anonymizadas (no contenido rendición) |

## Integraciones

M13 NIIF · M8 cartera · M10 asamblea · M24 proveedores · M26 pólizas exigidas · M22 disputas/contrato gestión · M34 auditoría · M33 SAC-L1/L2 · M1 `management_company_id` · M36 firma.

## Paridad mercado y moat

- **Edifito / Properix:** transparencia y reportes — cubierto con portal + paquete firmado.
- **SIPHO / Helisa:** presupuesto y estados — **M32** añade **workflow consejo/asamblea** y **licitación integrada** (moat **D17** junto M34).

## Licitación avanzada (GAP-17)

Subasta inversa y e-procurement: [modulo-licitacion-avanzada-e-procurement.md](modulo-licitacion-avanzada-e-procurement.md) (fase P2+).

## Gate

**G-ACCOUNTABILITY** — plantillas rendición revisadas legal + umbral licitación no sobrepromete Ley 675; copy portal transparencia aprobado.

## Crítico (rodada CEO M32)

- **Riesgos:** publicar borrador sin aprobación; fuga ofertas antes de cierre; residente ve salarios.
- **Evidencia faltante:** dictamen umbrales legales por tipo conjunto; integración banco piloto.
- **Decisión:** rendición y licitación en **mismo módulo M32** con subdominios `accountability` y `procurement` en API.

---

---
title: Módulo — Rendición de cuentas y licitaciones
status: accepted
locale_producto: es-CO
module_id: M32
department_ids: DPT-19, DPT-10, DPT-04, DPT-12
capa: B
prioridad_demo: P2
profiles: P-ADM, P-COP, P-AUTO, P-CON, P-RES
---

# Rendición de cuentas rigurosa y compras competitivas (M32)

GestiaPH unifica **transparencia financiera periódica** («prestación de cuentas» / **rendición de cuentas** ante consejo, asamblea y residentes) con **procesos formales de cotización y licitación** para gastos del conjunto. Opera sobre el libro **M13** y el directorio **M24** sin duplicar contabilidad.

> **Cumplimiento:** Ley 675/2001 exige informes de gestión y aprobación de cuentas en asamblea; el **reglamento de propiedad horizontal** y actas pueden fijar umbrales de contratación. GestiaPH ofrece **plantillas, trazabilidad y aprobaciones configurables** — no sustituye dictamen legal ni revisor fiscal.

## Personas

| Persona | Uso |
| --- | --- |
| Administrador PH (L2) | Abre periodo rendición, adjunta soportes, publica borrador |
| Contador (P-CON) | Certifica saldos, conciliación, anexos NIIF; firma bloque contable |
| Consejo (DB-D) | Revisa rendición intertrimestral; aprueba licitaciones según umbral |
| Asamblea (M10) | Vota aprobación de cuentas; acta enlaza paquete M32 |
| Director administradora (L1) | Consolida rendición portfolio (KPI transparencia, SLA publicación) |
| Residente (L3) | Consulta **portal transparencia** (nivel configurado por conjunto) |
| Proveedor (M24) | Envía cotización en proceso licitación (invitación segura) |

## Parte A — Rendición de cuentas

### A.1 Periodos y estados

| Estado rendición | Significado |
| --- | --- |
| `borrador` | Armado interno admin + contador |
| `pendiente_consejo` | En revisión DB-D |
| `pendiente_asamblea` | Listo para orden del día M10 |
| `aprobada` | Acta asamblea vinculada; periodo cerrado a público |
| `observada` | Consejo/asamblea devuelve correcciones; historial versiones |

Periodos típicos: **mensual** (consejo), **trimestral** (publicación residentes opcional), **anual** (asamblea obligatoria Ley 675).

### A.2 Paquete de rendición (checklist)

Cada rendición compone automáticamente y permite edición controlada:

| Bloque | Fuente GestiaPH | Adjunto manual |
| --- | --- | --- |
| **Resumen ejecutivo** | Narrativa admin | — |
| **Ingresos y recaudo** | M8, M9, Wompi settlements | Extracto banco firmado |
| **Egresos por rubro** | M13 mayor + etiquetas presupuesto | Facturas clave |
| **Presupuesto vs ejecución** | M13 presupuesto | — |
| **Cartera y mora** | M8 edades | — |
| **CxP y proveedores** | M13, M24 | — |
| **Obras y CAPEX** | M23, órdenes M11 | Actas obra |
| **PQRS y servicio** | M5 métricas SLA | — |
| **Seguros y siniestros** | M26 | — |
| **Estados NIIF** | M13 «paquete asamblea» | Bloque firmas contador |

**Hash del PDF final** y **versionado** inmutable en auditoría **M34**.

### A.3 Conciliación y prueba de caja

- Importación extracto bancario (CSV/OFX roadmap).
- Matriz: saldo libro vs banco; partidas conciliatorias pendientes.
- **Semáforo:** verde = sin diferencias materiales; amarillo = observación consejo; rojo = bloquea publicación hasta resolución (configurable).

### A.4 Portal transparencia (L3)

Configurable por conjunto (consejo aprueba política):

| Nivel | Contenido visible residente |
| --- | --- |
| **Mínimo** | Resumen egresos por rubro + rendición anual aprobada |
| **Estándar** | + presupuesto anual + actas asamblea |
| **Ampliado** | + licitaciones adjudicadas + contratos marco (redacción sensible enmascarada) |

Sin exponer: nómina por empleado, datos personales de morosos, expedientes jurídicos activos.

### A.5 Enlaces gobierno

- **M10 asamblea:** punto del día «Aprobación de cuentas» → voto registra enlace a rendición `aprobada`.
- **M31 traspaso:** rendición de corte obligatoria en checklist cierre administradora saliente.

## Parte B — Licitaciones y cotizaciones

### B.1 Cuándo licitar

Umbrales por **coproperty** (COP), categoría de gasto y tipo de contrato:

| Regla ejemplo | Aprobador |
| --- | --- |
| &lt; UM_MENOR | Solo admin PH |
| UM_MENOR – UM_LICITACION | Mínimo 3 cotizaciones comparadas |
| ≥ UM_LICITACION o obra estructural | Proceso licitación formal + consejo/asamblea según reglamento |

Plantillas CEO default; editable con acta consejo.

### B.2 Tipos de proceso

| Tipo | Uso |
| --- | --- |
| **Cotización abierta** | Invitación a proveedores categoría M24 |
| **Cotización restringida** | Lista corta preaprobada |
| **Licitación pública digital** | Plazo, Q&A, cierre automático |
| **Subasta inversa** (roadmap) | Suministros commodities |

### B.3 Flujo estados

`borrador` → `publicada` → `recepcion_cotizaciones` → `evaluacion` → `adjudicacion_pendiente` → `adjudicada` | `desierta` | `anulada`

- **Sobre cerrado digital:** ofertas ocultas hasta `fecha_cierre`; timestamp y usuario que abre sobre auditado.
- **Modo transparente:** cotizaciones visibles para consejo en tiempo real (flag por proceso).

### B.4 Matriz comparativa

Criterios ponderados (plantilla):

| Criterio | Peso % default |
| --- | --- |
| Precio total | 40 |
| Plazo / SLA | 20 |
| Experiencia / evaluación M24 | 15 |
| Garantías / póliza M26 | 15 |
| Sostenibilidad / especificación técnica | 10 |

Puntuación automática + comentario evaluador; **conflicto de interés** declarado antes de votar (M34).

### B.5 Post-adjudicación

- Genera **orden de compra / contrato** en M24.
- Borrador causación M13 al recibir factura.
- Publicación resumen en portal transparencia (si política lo exige).

## Superficies

| Shell | Funciones |
| --- | --- |
| **DB-B** `/admin` | CRUD rendición, licitaciones, invitaciones proveedor |
| **DB-C** `/contador` | Certificación contable, conciliación |
| **DB-D** `/consejo` | Aprobaciones, apertura sobres, votos adjudicación |
| **DB-A** `/director` | KPI % conjuntos con rendición al día; cola licitaciones críticas |
| **DB-E** App Residente | Portal transparencia lectura |
| **DB-0** `/platform` | Solo métricas agregadas anonymizadas (no contenido rendición) |

## Integraciones

M13 NIIF · M8 cartera · M10 asamblea · M24 proveedores · M26 pólizas exigidas · M22 disputas · M34 auditoría · M33 SAC (consultas sobre rendición).

## Paridad mercado y moat

- **Edifito / Properix:** transparencia y reportes — cubierto con portal + paquete firmado.
- **SIPHO / Helisa:** presupuesto y estados — **M32** añade **workflow consejo/asamblea** y **licitación integrada** (moat **D17** junto M34).

## Gate

**G-ACCOUNTABILITY** — plantillas rendición revisadas legal + umbral licitación no sobrepromete Ley 675; copy portal transparencia aprobado.

## Crítico (rodada CEO M32)

- **Riesgos:** publicar borrador sin aprobación; fuga ofertas antes de cierre; residente ve salarios.
- **Evidencia faltante:** dictamen umbrales legales por tipo conjunto; integración banco piloto.
- **Decisión:** rendición y licitación en **mismo módulo M32** con subdominios `accountability` y `procurement` en API.