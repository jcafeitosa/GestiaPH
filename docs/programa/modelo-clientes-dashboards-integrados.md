---
title: Modelo clientes, relaciones y dashboards integrados
status: accepted
locale_producto: es-CO
owner_decision: CEO 2026-12-08
modules: M14, transversal
---

# Todos son clientes GestiaPH — relaciones y dashboards

GestiaPH atiende **varios tipos de cliente de plataforma** (quien paga la licencia) y, dentro de cada uno, **relaciones B2B2C** donde un actor gestiona a otro. Los **operadores internos** usan la capa **L0** (**DB-0** `/platform`). Los **dashboards** de clientes y comunidad se diferencian por **ámbito de datos** y se **integran** con la misma biblioteca de widgets (M14).

**Mapa rápido DB-0–F:** [mapa-dashboards-completo.md](mapa-dashboards-completo.md) · **Plataforma SaaS L0:** [dashboard-plataforma-saas.md](dashboard-plataforma-saas.md).

## 1. Cuatro capas (L0–L3 — no confundir)

| Capa | Nombre (es-CO) | Entidad | Paga licencia GestiaPH | Ejemplo |
| --- | --- | --- | --- | --- |
| **L0 — Operador plataforma** | **GestiaPH interno** | `platform_id` (global) | N/A (es el proveedor SaaS) | Equipo ops / soporte GestiaPH |
| **L1 — Cliente plataforma** | **Cliente GestiaPH** | `management_company_id` **o** copropiedad directa | **Sí** (factura SaaS) | Administradora ABC; Edificio XYZ autogestionado |
| **L2 — Cliente operativo** | **Copropiedad administrada** | `copropiedad_id` bajo L1 | No (contrato con administradora) | Conjunto «Torres del Parque» de la administradora |
| **L3 — Usuario final / comunidad** | **Residente, copropietario, visitante** | `unit_id` + personas | No (cuota PH / uso app) | Familia en apto 501 |

**Regla producto:** L2 **nunca** ve datos de otro L2 salvo usuario con rol L1 (portfolio). L3 **nunca** ve operación interna del conjunto (cartera agregada, nómina ajena). **L0** no navega datos de conjunto sin **sesión de soporte** auditada (ver DB-0).

```mermaid
flowchart TB
  L0[L0 DB-0 /platform]
  GP[GestiaPH SaaS producto]
  L0 -->|opera| GP
  GP --> L1A[Cliente L1 Administradora P-ADM]
  GP --> L1B[Cliente L1 Copropiedad directa P-AUTO]
  L1A -->|gestiona como clientes operativos| L2[Copropiedades L2]
  L1B --> L2b[Mismo tenant copropiedad]
  L2 --> L3[Residentes copropietarios L3]
  L2b --> L3
```

## 2. Perfiles vs capa de cliente

| Perfil [P-*](../product/modelo-departamentos-perfil-cliente.md) | Capa dominante | Dashboard / app |
| --- | --- | --- |
| **P-PLT** (ops, soporte, finance interno) | **L0** | Web `/platform` — **DB-0** |
| **P-ADM** (director, equipos central) | **L1** | Web `/director` — portfolio |
| **P-ADM** (administrador de sede asignado) | **L2** (contexto) | Web `/admin` |
| **P-COP / P-AUTO** (admin PH, consejo) | **L1 o L2** | Web `/admin` |
| **P-CON** | **L2** (subset) | Web `/contador` |
| **P-RES / copropietario** | **L3** | App **Residente** |
| **P-CAM** | **L2** (turno) | App **Campo** |

Una **empresa administradora** es cliente L1; los **conjuntos que administra** son sus clientes operativos L2, pero cada conjunto sigue siendo **tenant aislado** (`coproperty_id` + RLS).

## 3. Shells de dashboard (diferenciación)

**Siete shells** (uno plataforma L0 + cuatro web cliente + dos apps); **un solo API** ([mapa-dashboards-completo.md](mapa-dashboards-completo.md)).

| Shell | ID | Ruta / superficie | Capa | Ámbito datos | Persona típica |
| --- | --- | --- | --- | --- | --- |
| **Plataforma SaaS** | **DB-0** | `/platform` | **L0** | Global plataforma | P-PLT, `platform_operator` |
| **Portfolio empresa** | **DB-A** | `/director` | L1 | Agregado N `coproperty_id` | Director P-ADM |
| **Operación conjunto** | **DB-B** | `/admin` | L2 | Un `copropiedad_id` activo | Admin PH, coordinador |
| **Contabilidad** | **DB-C** | `/contador` | L2 | Subset copropiedades | Contador P-CON |
| **Consejo** (fase 2) | **DB-D** | `/consejo` | L2 | Lectura + aprobaciones | Presidente consejo |
| **Comunidad** | **DB-E** | App Residente | L3 | `unit_id` + membership | P-RES |
| **Campo** | **DB-F** | App Campo | L2/L3 | `copropiedad_id` turno | Portería, staff |

**Diferenciar en UI (es-CO):**

| Shell | Título header sugerido | No mostrar aquí |
| --- | --- | --- |
| DB-0 | «Plataforma GestiaPH» | Operación diaria de un solo conjunto (salvo soporte) |
| DB-A | «Portfolio · [Administradora]» | Botones portería visitante individual |
| DB-B | «Copropiedad activa: [Nombre]» | Ranking mora de otras sedes (salvo drill-down link) |
| DB-C | «Contabilidad · [Copropiedad]» | PQRS operativos |
| DB-E | «Mi unidad» | Panel admin, ads no aprobados |

## 4. Integración (misma plataforma)

| Mecanismo | Comportamiento |
| --- | --- |
| **Biblioteca widgets** | Misma tarjeta con `scope: platform \| portfolio \| coproperty \| unit` ([dashboards-personas](dashboards-personas.md)) |
| **Drill-down** | W-D1 ranking → clic sede → abre `/admin?coproperty_id=` (si permiso) |
| **Selector** | Header «Copropiedad activa» en DB-B y al cambiar contexto en DB-A |
| **Departamentos** | Menú lateral agrupa módulos DPT; visibilidad por M2/U44 |
| **Marketplace** | M29 campañas: plantilla portfolio (L1) → aplica a sedes L2; M30 solo catálogo aprobado por L2 |
| **Marca** | White-label L1 en app L3 (logo administradora) sin mezclar datos |
| **SAC** | **M33** tres colas: L0 soporte SaaS; L1 mesa administradora; L2 residentes (enlace opcional M5 PQRS) |
| **Transparencia** | **M32** doble vía: (A) portal **L3** gastos del conjunto; (C) **prestación administradora → consejo** DB-D; opcional extracto admin en app si nivel `ampliado` — [matrices](../product/matriz-portal-transparencia-m32.md) |
| **Jurídico / cobranza** | **Centro jurídico** DB-A/DB-B: asesoría M22 + embudo mora M8; proveedor administradora (cobro servicio) o conjunto directo |

```mermaid
flowchart LR
  subgraph integrate [Integración]
    Lib[Biblioteca widgets M14]
    Mod[M1-M34 módulos]
    API[apps/api RLS]
  end
  DB0[DB-0 Plataforma] --> Lib
  DBA[DB-A Portfolio] --> Lib
  DBB[DB-B Conjunto] --> Lib
  Lib --> Mod
  Mod --> API
```

## 5. Módulos por shell (mapa resumido)

Leyenda: **●** panel/menú principal · **◐** lectura o acción limitada · **—** no expuesto

| Módulo | DB-0 L0 | DB-A L1 | DB-B L2 | DB-C | DB-D | DB-E L3 | DB-F |
| --- | --- | --- | --- | --- | --- | --- | --- |
| M1 Directorio | ◐ meta tenant | ◐ alta | **●** | ◐ | ◐ | ◐ mi unidad | — |
| M3 Portería | ◐ alertas | ◐ KPI | **●** | — | — | ◐ visitas | **●** |
| M5 PQRS | — | **●** agregado | **●** | — | ◐ | **●** | ◐ |
| M6 Comunicaciones | — | **●** plantilla | **●** | — | ◐ | **●** | ◐ |
| M8 Cartera | ◐ agregado Wompi | **●** ranking | **●** | **●** | ◐ | **●** pago | — |
| M9 Pagos | ◐ volumen | ◐ % recaudo | ◐ | — | — | **●** | — |
| M13 Contabilidad | ◐ PT / SLA | **●** consolidado | ◐ | **●** | ◐ NIIF | — | — |
| M11 / M21 / M23 | ◐ | ◐ SLA | **●** | — | — | — | **●** |
| M14 Dashboards | **●** home | **●** home | **●** home | ◐ | ◐ | home app | home app |
| M22 Jurídico | — | **●** central + `/director/centro-juridico` | **●** sede + `/admin/centro-juridico` | ◐ mora | ◐ | — | — |
| M24–M26 Proveedores… | — | ◐ | **●** | ◐ | — | — | ◐ |
| M27–M30 Marketplace | **●** gobierno | **●** campañas | **●** local | — | ◐ ads | **●** M30 | — |
| **M31** Traspaso administradora | **●** cola global | **●** cola saliente/entrante | **●** asistente | ◐ corte | **●** acta | ◐ (sin cambio app) | — |
| **M32** Rendición / licitación | ◐ KPI agregado | ◐ portfolio | **●** | **●** certifica | **●** aprueba | ◐ portal | — |
| **M33** SAC | **●** L0 | **●** L1 | **●** L2 | — | — | **●** tickets | ◐ campo |
| **M34** Compliance | ◐ políticas L0 | **●** semáforo | **●** | **●** DIAN | ◐ lectura | — | — |
| **M35** Conciliación | **●** SaaS | **●** portfolio | **●** · `/finanzas` | **●** | ◐ | — | — |
| **M36** Firma / aprobaciones | — | ◐ plantillas L1 | **●** · `/consejo` | ◐ NIIF | **●** actas | ◐ firmar | — |
| **M37** Observabilidad / audit uso | **●** `/platform/observability` | **●** portfolio | **●** `/admin/auditoria-uso` | **●** trazas | ◐ | — | — |
| **M38** Google correo/agenda/docs | — | **●** `/director/google` | **●** `/admin/google` | ◐ | ◐ agenda L1/L2 | — | — |

Detalle por departamento: [modelo-departamentos-perfil-cliente.md](../product/modelo-departamentos-perfil-cliente.md).

## 6. Widgets integrados (roadmap post-P0)

Además de W-A1–A6 y W-D1–D3 ([dashboards-personas](dashboards-personas.md)):

| ID | Shell | Widget | Módulo |
| --- | --- | --- | --- |
| W-P0–P8 | DB-0 | KPIs plataforma (MRR, L1/L2/L3, Wompi, DIAN, IoT, Ads, M31) | M14 — ver [dashboard-plataforma-saas](dashboard-plataforma-saas.md) |
| W-D4 | DB-A | Recaudo % portfolio + tendencia 30d | M8, M14 |
| W-D5 | DB-A | Campañas ads activas / pendientes aprobación | M29 |
| W-D6 | DB-A | Conjuntos sin sincronización hardware | M12 |
| W-B7 | DB-B | Parceiros activos / pendientes catálogo | M30 |
| W-B8 | DB-B | Expedientes jurídicos abiertos | M22 |
| W-A7 | DB-A | Centro jurídico portfolio (asesoría, cobranza, honorarios) | M22, M8, [spec](../product/modulo-dashboard-asesoria-juridica-cobranza.md) |
| W-B10 | DB-B | Centro jurídico conjunto (tabs asesoría / cobranza) | M22, M8 |
| W-B9 | DB-B | Talento humano en turno (portería/staff) | M11, DPT-05 |
| W-E1 | DB-E | Próximo pago / saldo unidad | M8, M9 |
| W-E2 | DB-E | Beneficios y parceiros aprobados | M30 |

## 7. M14 — módulo transversal

**M14** no es solo «KPIs»: es el **motor de shells DB-0–F** — composición de layout, permisos por widget, y enlaces a módulos M1–M31. Implementación futura: `dashboard_layout` por rol + ámbito (`platform` | `management_company_id` | `copropiedad_id`).

## 7bis. SLA operación conjunto (COO — DB-A / DB-B)

Metas **configurables** por `coproperty_id`; copy marketing es-CO qualitativo hasta piloto (**G-OPS**).

| Proceso | DB-A (default sugerido) | DB-B (administradora) |
| --- | --- | --- |
| Registro visitante walk-in | ≤ 3 min | % sedes bajo meta en portfolio |
| Paquete → residente | ≤ 48 h desde recepción | Reporte semanal por sede |
| OT emergencia asignación | ≤ 2 h | OT críticas sin asignar en cualquier sede |
| Cierre turno portería | Checklist completo antes relevo | Plantilla replicable N conjuntos |
| Reserva — conflicto | Detección atómica; cola admin | Políticas vía [portfolio ops](../product/modulo-operacion-multi-sede.md) |

### Widgets operativos COO (extensión W-A*)

| Widget | Fuente | SLA visual |
| --- | --- | --- |
| OT abiertas críticas | M11 | Rojo si > 48 h sin asignar |
| Paquetes pendientes | M4 | Ámbar si > 72 h |
| Reservas hoy | M7 | Rojo si doble reserva |
| Activos en mantenimiento | M23 | Conteo por categoría |
| Contratos proveedor por vencer | M24 | 30 / 15 / 7 días |

**Regla DB-B:** agregados **nunca** mezclan bitácora detallada de portería; siempre drill-down por `coproperty_id`.

## 8. Paquetes comerciales y shells

| Paquete | Shells incluidos |
| --- | --- |
| Enterprise administradora | DB-A + DB-B (todas las sedes) + DB-C opcional + apps L3/L2 |
| Conjunto completo P-COP/P-AUTO | DB-B + DB-D opcional + apps |
| Solo residentes | DB-E (licencia mínima conjunto) |

## 9. Gates y riesgos

| Riesgo | Mitigación |
| --- | --- |
| Mezclar portfolio y sede en una vista | Rutas separadas DB-A / DB-B; Crítico UX-D5 |
| Administradora ve unidad L3 sin base legal | Solo agregados; detalle unidad solo en DB-B con rol |
| Copropiedad directa sin L1 | DB-A oculto; solo DB-B; M28 directorio para buscar administradora |

## Referencias

- [Dashboard plataforma SaaS DB-0](dashboard-plataforma-saas.md)
- [Mapa completo DB-0–F](mapa-dashboards-completo.md)
- [Dashboards y personas](dashboards-personas.md)
- [Empresa administradora](../product/modulo-empresa-administradora.md)
- [Departamentos y perfiles](../product/modelo-departamentos-perfil-cliente.md)
- [Catálogo M14](../programa/catalogo-modulos.md)
- ADR-001 multi-tenant RLS

---

---
title: Modelo de clientes y dashboards integrados
status: draft
locale_producto: es-CO
---

# Modelo de clientes y dashboards integrados

## Tipos de cliente (tracks onboarding)

| Código | Cliente | `management_company_id` | Dashboard principal |
| --- | --- | --- | --- |
| **P-ADM** | Empresa administradora L1 | Sí (propia) | Portafolio N copropiedades |
| **P-COP** | Copropiedad bajo administradora | Vía vínculo ACTIVE | Operación conjunto (scoped) |
| **P-AUTO** | Conjunto autogestionado | No (`SELF`) | Consejo + operación interna |
| **P-CTR** | Contratista / integrador (portería IoT) | Opcional | Acceso por conjunto delegado |

## Dashboards integrados (visión)

- **L1:** salud del portafolio (onboarding %, PQRS SLA, M31 abiertos).
- **Conjunto:** portería, PQRS, comunicaciones (módulos prioritarios mercado CO).
- **CS interno GestiaPH:** cola única por track P-* y casos M31.

## Aislamiento

Todo widget y métrica filtra por políticas en [blueprint RLS](../architecture/blueprint-tenant-rls.md).

---

---
title: Modelo clientes — dashboards integrados (DB-A / DB-B)
status: accepted
locale_producto: es-CO
last_updated: 2026-12-08
owner: COO
note: M21–M26 = integraciones main (Wompi, DIAN, WhatsApp…); SLA ops usa M3–M7, M15–M17.
references:
  - dashboards-personas.md
  - ../product/modulo-empresa-administradora.md
  - ../product/departamento-administrativo-operaciones.md
---

# Dashboards integrados — administradora vs conjunto

Dos perfiles de **cliente operativo** comparten módulos (M3–M7, M11, M15–M16) pero con **SLA, agregación y runbooks** distintos. Complementa widgets M29–M30 (main) sin duplicar rutas.

## Perfiles

| ID | Cliente | Quién opera día a día | Vista principal | Alcance datos |
| --- | --- | --- | --- | --- |
| **DB-A** | **Conjunto único** (autogestionado o con administrador externo) | Administrador PH + portería del conjunto | `/admin` una `coproperty_id` | Una sede; sin ranking entre conjuntos |
| **DB-B** | **Empresa administradora** multi-sede | Director + coordinador operaciones + administradores por conjunto | `/director` + `/admin` con selector | Portfolio N copropiedades; SLA por sede y **consolidado** |

```mermaid
flowchart LR
  subgraph DBA [DB-A — una sede]
    A1[Admin PH]
    A2[Portería]
    A3[Staff mantenimiento]
  end
  subgraph DBB [DB-B — administradora]
    B1[Director portfolio]
    B2[Coord. operaciones]
    B3[Admin PH por conjunto]
    B4[Portería por sede]
  end
  M3[M3 Portería] --> DBA
  M3 --> DBB
  M14[M14 Dashboards] --> DBA
  M14 --> DBB
```

## Widgets operativos (extensión COO)

Además de [dashboards-personas.md](dashboards-personas.md) (W-A*, W-D*), el COO define:

### DB-A — Administrador PH (sede)

| Widget | Fuente | SLA visual |
| --- | --- | --- |
| OT abiertas críticas | M11 | Rojo si > 48 h sin asignar |
| Paquetes pendientes entrega | M4 | Ámbar si > 72 h en bodega |
| Reservas hoy / conflictos | M7 | Rojo si doble reserva detectada |
| Activos en mantenimiento | M15 | Conteo por categoría |
| Contratos proveedor por vencer | M16 | 30 / 15 / 7 días |

### DB-B — Director / coordinador operaciones

| Widget | Fuente | Notas |
| --- | --- | --- |
| Ranking SLA portería 24 h | M3 agregado | Por `coproperty_id`; drill-down |
| Paquetes rezagados por sede | M4 | Ordenar por antigüedad |
| OT vencidas por conjunto | M11 | Excluye OT «programada» futura |
| Incidentes MQTT sin cerrar | M12 → M11 | Handoff técnico CSO; COO ve conteo operativo |
| Proveedores en incumplimiento | M16 | Contrato + OT atrasada |

**Regla:** agregados DB-B **nunca** mezclan bitácora detallada de portería en una sola lista infinita; siempre **desglose por sede** al expandir (paridad debate CPO — RBAC).

## SLA operación conjunto (definición COO)

| Proceso | DB-A (config default) | DB-B (empresa administradora) |
| --- | --- | --- |
| Registro ingreso visitante walk-in | ≤ 3 min desde llegada a portería | Igual por sede; **meta portfolio:** % sedes bajo meta |
| Entrega paquete al residente | ≤ 48 h desde recepción (excepto retención legal) | Reporte semanal por sede |
| Respuesta OT emergencia (agua, eléctrico) | Asignación ≤ 2 h; cierre según tipo | Director ve OT críticas sin asignar en cualquier sede |
| Cierre turno portería | Checklist 100 % antes de relevo | Plantilla replicable N conjuntos |
| Reserva — confirmación | Automática si reglas ok; conflicto ≤ 15 min resolución | Políticas por plantilla empresa |

Parametrización por `coproperty_id`; la administradora (DB-B) puede **empujar plantillas** sin sobrescribir excepciones documentadas del conjunto.

## Integración departamentos (DPT)

| Depto producto | Dashboard |
| --- | --- |
| DPT-02 Operaciones sede | DB-A widgets operativos |
| DPT-07 Coordinación multi-sede | DB-B consolidado + selector |
| DPT-09 Mantenimiento / activos | OT + patrimonio |
| DPT-10 Proveedores | Cartera contratos + compras |

Ver [modelo-departamentos-perfil-cliente.md](../product/modelo-departamentos-perfil-cliente.md).

## Fuera de alcance COO (handoff CSO)

- Política de retención CCTV, biometría, export forense → **CSO** (`debate-cso.md`, OPS-WF01); **M21 main** = Wompi titular, no seguridad.
- Respuesta a intrusión perimetral → runbook CSO; COO solo recibe **tarea** en M11 si afecta operación diaria.

---

---
title: Modelo clientes — dashboards integrados (DB-A / DB-B)
status: accepted
locale_producto: es-CO
last_updated: 2026-12-08
owner: COO
note: M21–M26 = integraciones main (Wompi, DIAN, WhatsApp…); SLA ops usa M3–M7, M15–M17.
references:
  - dashboards-personas.md
  - ../product/modulo-empresa-administradora.md
  - ../product/departamento-administrativo-operaciones.md
---

# Dashboards integrados — administradora vs conjunto

Dos perfiles de **cliente operativo** comparten módulos (M3–M7, M11, M15–M16) pero con **SLA, agregación y runbooks** distintos. Complementa widgets M29–M30 (main) sin duplicar rutas.

## Perfiles

| ID | Cliente | Quién opera día a día | Vista principal | Alcance datos |
| --- | --- | --- | --- | --- |
| **DB-A** | **Conjunto único** (autogestionado o con administrador externo) | Administrador PH + portería del conjunto | `/admin` una `coproperty_id` | Una sede; sin ranking entre conjuntos |
| **DB-B** | **Empresa administradora** multi-sede | Director + coordinador operaciones + administradores por conjunto | `/director` + `/admin` con selector | Portfolio N copropiedades; SLA por sede y **consolidado** |

```mermaid
flowchart LR
  subgraph DBA [DB-A — una sede]
    A1[Admin PH]
    A2[Portería]
    A3[Staff mantenimiento]
  end
  subgraph DBB [DB-B — administradora]
    B1[Director portfolio]
    B2[Coord. operaciones]
    B3[Admin PH por conjunto]
    B4[Portería por sede]
  end
  M3[M3 Portería] --> DBA
  M3 --> DBB
  M14[M14 Dashboards] --> DBA
  M14 --> DBB
```

## Widgets operativos (extensión COO)

Además de [dashboards-personas.md](dashboards-personas.md) (W-A*, W-D*), el COO define:

### DB-A — Administrador PH (sede)

| Widget | Fuente | SLA visual |
| --- | --- | --- |
| OT abiertas críticas | M11 | Rojo si > 48 h sin asignar |
| Paquetes pendientes entrega | M4 | Ámbar si > 72 h en bodega |
| Reservas hoy / conflictos | M7 | Rojo si doble reserva detectada |
| Activos en mantenimiento | M15 | Conteo por categoría |
| Contratos proveedor por vencer | M16 | 30 / 15 / 7 días |

### DB-B — Director / coordinador operaciones

| Widget | Fuente | Notas |
| --- | --- | --- |
| Ranking SLA portería 24 h | M3 agregado | Por `coproperty_id`; drill-down |
| Paquetes rezagados por sede | M4 | Ordenar por antigüedad |
| OT vencidas por conjunto | M11 | Excluye OT «programada» futura |
| Incidentes MQTT sin cerrar | M12 → M11 | Handoff técnico CSO; COO ve conteo operativo |
| Proveedores en incumplimiento | M16 | Contrato + OT atrasada |

**Regla:** agregados DB-B **nunca** mezclan bitácora detallada de portería en una sola lista infinita; siempre **desglose por sede** al expandir (paridad debate CPO — RBAC).

## SLA operación conjunto (definición COO)

| Proceso | DB-A (config default) | DB-B (empresa administradora) |
| --- | --- | --- |
| Registro ingreso visitante walk-in | ≤ 3 min desde llegada a portería | Igual por sede; **meta portfolio:** % sedes bajo meta |
| Entrega paquete al residente | ≤ 48 h desde recepción (excepto retención legal) | Reporte semanal por sede |
| Respuesta OT emergencia (agua, eléctrico) | Asignación ≤ 2 h; cierre según tipo | Director ve OT críticas sin asignar en cualquier sede |
| Cierre turno portería | Checklist 100 % antes de relevo | Plantilla replicable N conjuntos |
| Reserva — confirmación | Automática si reglas ok; conflicto ≤ 15 min resolución | Políticas por plantilla empresa |

Parametrización por `coproperty_id`; la administradora (DB-B) puede **empujar plantillas** sin sobrescribir excepciones documentadas del conjunto.

## Integración departamentos (DPT)

| Depto producto | Dashboard |
| --- | --- |
| DPT-02 Operaciones sede | DB-A widgets operativos |
| DPT-07 Coordinación multi-sede | DB-B consolidado + selector |
| DPT-09 Mantenimiento / activos | OT + patrimonio |
| DPT-10 Proveedores | Cartera contratos + compras |

Ver [modelo-departamentos-perfil-cliente.md](../product/modelo-departamentos-perfil-cliente.md).

## Fuera de alcance COO (handoff CSO)

- Política de retención CCTV, biometría, export forense → **CSO** (`debate-cso.md`, OPS-WF01); **M21 main** = Wompi titular, no seguridad.
- Respuesta a intrusión perimetral → runbook CSO; COO solo recibe **tarea** en M11 si afecta operación diaria.