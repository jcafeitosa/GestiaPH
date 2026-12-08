---
title: Debate CHRO — talento humano y app Campo
status: accepted
locale: pt-BR
rounds: 6
module_focus: M11,DPT-05,M3
detalle_es_co: docs/programa/debates/debate-chro-detalle-es-co.md
---

# Debate CHRO (6 rodadas)

**Transcrição expandida (rodadas 1–6, propuesta Crítico, gates G-RH-* / G-DPA-GEO):** [debate-chro-detalle-es-co.md](debate-chro-detalle-es-co.md).

Base competitiva: **iHabitar** (3 apps + Staff), **SIPHO** (app vigilante + nómina territory), **SmartPH** (U42 capacitación), moat GestiaPH **U25–U26** evaluación desempeño com trazabilidade.

## R1 — RH administradora vs empleados del conjunto

**CHRO propõe:** Um módulo com `employment_type` (`direct` / `management_company` / `vendor`), NIT empleador por fila, RBAC **P-ADM** / **P-COP** / **P-CAM**; copropietario só agregados.

**Crítico:** (1) Portfolio sem RLS = Habeas. (2) Outsourcing vigilância — dictamen Legal. (3) Rol `hr_coordinator` P2.

**Decisão:** Directorio unificado con etiquetas es-CO; export nómina **por empleador**; matriz DPT-05 publicada.

## R2 — Tablero, agenda, evaluación y trazabilidad

**CHRO propõe:** Taskboard + `TaskActivity` P1–P2; evaluación formal **P3**; KPIs só insumo; sin 360 residente sobre vigilancia.

**Crítico:** (1) Evaluación em P0 dilui portería. (2) G-RH-EVAL antes copy landing. (3) Auditoría expediente.

**Decisão:** Estados Kanban es-CO; gate **G-RH-EVAL**; cierre humano obrigatório.

## R3 — Turnos M3 + M11 + App Campo

**CHRO propõe:** `StaffShift` + `TimeEntry`; minuta **RH-M3** ligada `shift_id`; UX-D6 PIN portería/staff; E5 inclui turnos.

**Crítico:** (1) Tablet sem PIN. (2) E5 só M11 = Excel paralelo. (3) Offline RH fora GA.

**Decisão:** Shell único + PIN; offline documentado antes promessa.

## R4 — Contratistas (RH-EXT) vs planta

**CHRO propõe:** `vendor` com App limitada; `VendorScorecard`; **M24** catálogo = WhatsApp (não confundir); enlace **M27**.

**Crítico:** (1) Export misto = erro PILA. (2) Badge Proveedor. (3) Sem `PerformanceReview` em vendor.

**Decisão:** Horas vendor → factura/M13; nunca arquivo PILA del conjunto.

## R5 — Límites PILA y export nómina

**CHRO propõe:** Export CSV/API + reconciliação DB-F; sem liquidador; disclaimer permanente; integração **off** até partner.

**Crítico:** (1) G-RH-LABORAL. (2) G-RH-PAYROLL-EXPORT. (3) Copy «nómina integrada» proibido sem PT.

**Decisão:** [departamento-rh](../../product/departamento-rh-recursos-humanos.md) § Límites PILA; eventos `payroll.export.generated` em P4.

## R6 — Síntesis + GPS Habeas

**CHRO propõe:** KPI-RH-B01–B10 (DB-B) e F01–F07 (DB-F); GPS/geofence **opt-in**, turno activo, default off; proposta Crítico **aceptada**.

**Crítico:** (1) G-DPA-GEO no consolidado. (2) Widgets M14 RH. (3) Path canónico `modulo-personal-colaboradores.md`.

**Decisão:** Gates **G-DPA-GEO**, **G-RH-EVAL**, **G-RH-PAYROLL-EXPORT** em [critico-consolidado](../critico-consolidado.md); merge producto wave C CEO 2026-12-08.

---

---
title: Debate CHRO — Talento humano y operación RH (GestiaPH)
status: draft
locale: es-CO
rodadas: 6
participante_chro: Talento humano CO (rol de producto; no asesoría laboral vinculante)
references:
  - docs/product/departamento-rh-recursos-humanos.md
  - docs/product/modulo-personal-colaboradores.md
  - docs/product/mercado-inicial-colombia.md
  - docs/programa/debates/debate-legal.md
  - docs/programa/debates/debate-critic.md
  - docs/programa/catalogo-modulos.md
last_updated: 2026-12-08
sync: wave-c
run_id: run_977cafea0571
---

# Debate CHRO — RH empresa administradora y empleados del conjunto (6 rodadas)

**Aviso legal:** Este documento es **debate de producto**. **No constituye asesoría laboral, de seguridad social ni dictamen sobre PILA, contratación o outsourcing.** Flujos disciplinarios, horas extra, vigilancia outsourced y nómina deben **validarse con abogado laboral colombiano** y proveedor de nómina habilitado antes de copy comercial o SLA.

**Postura CHRO en todas las rodadas:** GestiaPH es **software de operación PH** con módulo **M11** (mantenimiento/órdenes staff), núcleo RH en **DPT-05** y **App Campo** (`PWA Campo` / futura nativa). El producto ofrece **expediente, turnos, tablero, trazabilidad operativa y export**; **no** liquida nómina ni presenta PILA.

**Formato por rodada:** postura CHRO → **Crítico (3 bullets, simulado)** → **decisión**. Fuente canónica debates: `docs/programa/debates/debate-*.md`.

**Convención IDs (evitar colisión con integraciones):**

| Referencia debate CHRO | Significado | ID catálogo programa |
| --- | --- | --- |
| **RH-M3** | Minuta y bitácora de vigilancia ligada a `staff_id` y turno | **M3** Portería |
| **RH-M11** | Órdenes de trabajo, checklist cuadrilla | **M11** Mantenimiento |
| **RH-EXT contratistas** | Personal `employment: vendor`, OT por proveedor | Marketplace **M27** + RH (no es **M24** WhatsApp) |

```mermaid
flowchart TD
  subgraph adm [Empresa administradora]
    DRH[Coordinador RH P-COP]
    DRH -->|asignación multi-sede| ST[StaffMember]
  end
  subgraph conj [Copropiedad]
    ADM[Administrador PH P-ADM]
    ADM --> ST
    ST --> T[Turnos + marcación]
    ST --> TB[Tablero tareas]
    T --> M3[RH-M3 minuta guardias]
    TB --> M11[RH-M11 órdenes]
  end
  subgraph campo [App Campo P-CAM]
    P[Portería]
    S[Staff aseo/mantenimiento]
    P --> M3
    S --> M11
  end
  ST --> EXP[Export novedades nómina externa]
  EXP -.->|no PILA en GestiaPH| PILA[Proveedor nómina CO]
```

---

## Rodada 1 — RH empresa administradora vs empleados directos del conjunto

### Pregunta

¿Un solo módulo RH sirve tanto a la **empresa administradora** (nómina central, cuadrillas en N conjuntos) como a los **empleados directos del conjunto** (vigilancia/aseo contratados por la copropiedad)?

### Posición CHRO

| Tema | Tesis | Riesgo si se mezcla mal |
| --- | --- | --- |
| Empleador legal | El **empleador** (NIT que paga SS y firma contrato) define expediente, políticas y export nómina. Puede ser **copropiedad** o **administradora**, nunca ambos en el mismo contrato activo sin trazabilidad. | Mezclar afiliaciones y contratos → sanciones MinTrabajo / auditoría interna |
| `employment_type` | `direct` (conjunto), `management_company` (administradora), `vendor` (proveedor) — **obligatorio** en cada `StaffMember` | Evaluar empleado interno con KPI de proveedor o viceversa |
| RBAC | **P-ADM** opera RH del `coproperty_id` activo; **P-COP** (coordinador RH administradora) ve portfolio con RLS + contrato SaaS | Filtración de salud/disciplina entre conjuntos |
| Copropietario | **Sin** acceso a expediente laboral individual; solo **agregados** para consejo/asamblea (rotación, cobertura turnos) si política lo permite | Rating público de vigilantes por residentes → conflicto y demanda |

### Contrapuntos (producto / ingeniería)

- **Producto:** «Un directorio único simplifica demo.»  
  **CHRO:** Un directorio **visual** puede unificarse; el **empleador** y `coproperty_id` de asignación deben ser explícitos en cada fila.
- **Ingeniería:** «¿Multi-tenant a nivel administradora?»  
  **CHRO:** Sí: `management_company_id` + `StaffAssignment` por sede; exports nómina **por NIT empleador**, no por conjunto solo.

### Decisiones (borrador)

1. Modelo `StaffMember` + `StaffAssignment` + `employment_type` como en [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md).
2. UI es-CO: etiquetas **«Empleado del conjunto»** vs **«Colaborador administradora»** vs **«Personal de proveedor»**.
3. **No** prometer «nómina unificada administradora + conjunto» sin definir NIT emisor en parametrización.

### Crítico (3 bullets)

- RH «portfolio» sin segregación de salud/disciplina entre `coproperty_id` es incidente Habeas y venta tóxica a administradoras.
- Outsourcing vigilancia vs empleado directo sin dictamen laboral convierte copy demo en responsabilidad solidaria del SaaS.
- Rol `P-COP` ambiguo (`director` genérico vs RH) rompe RBAC antes de existir `hr_coordinator`.

### Decisión

- **Sí** directorio unificado con `employment_type` + NIT empleador en cada fila; exports por empleador.
- UI es-CO con tres etiquetas de vínculo (conjunto / administradora / proveedor).
- Rol **`hr_coordinator`** documentado para P2; hasta entonces `director` + permiso RH explícito en matriz DPT-05.

---

## Rodada 2 — Taskboard, agenda, evaluación y trazabilidad (requisito usuario)

### Pregunta

Competencia (Edifia, SmartPH) ofrece tablero y tareas; el mercado pide **evaluación de desempeño** y **trazabilidad**. ¿Qué es MVP vs diferenciador?

### Posición CHRO

| Capacidad | MVP (P1–P2) | Diferenciador (P3) |
| --- | --- | --- |
| **Tablero de tareas** | Kanban por estados; origen manual, PQRS, orden M11, checklist turno | Tareas desde MQTT con auditoría |
| **Agenda** | Turnos + tareas con hora; TZ Bogotá | ICS export |
| **Trazabilidad** | `TaskActivity`, comentarios, fotos, quién cambió estado | Timeline unificado turno + minuta + tareas |
| **Evaluación** | Ciclos + rúbricas por rol; supervisor → cierre admin | KPI automático parcial (sin sustituir juicio humano) |

**Requisito usuario (entrevistas programa):** «Saber quién hizo qué y cuándo» en portería y mantenimiento — alineado a shell **DB-B** (`work_task`, eventos workforce).

### Debate crítico

- **Marketing:** «Evaluación 360 con residentes.»  
  **CHRO:** **Rechazado** para vigilancia; solo supervisor y métricas objetivas del sistema.
- **Legal (ref. debate-legal):** Trazabilidad ≠ prueba judicial laboral; conservación y acceso a expediente bajo Ley 1581.

### Decisiones (borrador)

1. Estados tareas es-CO: *Por hacer · En curso · En revisión · Hecho · Bloqueado*.
2. Evaluación: obligatorio **cierre humano**; KPIs solo **insumo** a rúbrica.
3. Auditoría: todo acceso a expediente RH y export registra actor + timestamp.

### Crítico (3 bullets)

- Empaquetar taskboard + evaluación + MQTT en P0 destruye narrativa portería y retrasa E1 sin valor residente.
- Sin wireframes de evaluación, el tablero se vende como «control total del empleado» — riesgo laboral y sindical.
- Prometer evaluación en landing sin **G-RH-EVAL** repite el patrón «soma competidores» del debate critic R1.

### Decisión

- P1–P2: tablero, agenda, trazabilidad `TaskActivity`; evaluación formal en **P3**.
- Cierre humano obligatorio; KPIs solo insumo a rúbrica.
- Gate **G-RH-EVAL** antes de copy comercial con «evaluación de desempeño».

---

## Rodada 3 — Turnos portería/aseo/mantenimiento — M11 + App Campo

### Pregunta

¿Cómo se programan turnos y se ejecutan en **App Campo** sin confundir sesión portería (`M3`) con staff (`M11`)?

### Posición CHRO

| Rol | Superficie | Funciones turno |
| --- | --- | --- |
| Vigilancia / portería | PWA Campo shell **portería** | Turno activo, minuta (**RH-M3**), marcación, checklist rondas |
| Aseo / mantenimiento | PWA Campo shell **staff** | Turno, órdenes **M11**, marcación, fotos evidencia |
| Supervisor | Web | Plantillas semanales, festivos CO, sustituciones, alertas huecos |

**UX-D6 (debate CPO):** un instalable, **cambio de rol con PIN**; `staff_id` único atraviesa M3 y M11.

```mermaid
sequenceDiagram
  participant Sup as Supervisor web
  participant API as GestiaPH API
  participant App as App Campo P-CAM
  Sup->>API: Publica StaffShift
  API->>App: Push cambio turno
  App->>API: TimeEntry clock_in
  App->>API: Bitácora / orden M11
  App->>API: TimeEntry clock_out
  API->>API: StaffKpiSnapshot DB-B
```

### Decisiones (borrador)

1. Turno sin `clock_in` opcional según política conjunto; alerta **no** bloqueo legal automático.
2. Minuta siempre ligada a `shift_id` cuando hay turno programado.
3. Offline portería: outbox documentado en roadmap; no prometer GA offline en RH.

### Crítico (3 bullets)

- Tablet portería sin re-auth PIN al cambiar shell deja visitantes y minuta expuestos a perfil staff (violación mínimo privilegio).
- E5 etiquetado solo «M11 tareas» sin turnos obliga a Excel paralelo — la demo RH pierde credibilidad frente a Edifia.
- Offline portería prometido antes de outbox documentado genera marcaciones huérfanas y disputas horas extra.

### Decisión

- UX-D6: switch portería/staff con **PIN**; `staff_id` único en M3 y M11.
- E5 incluye **StaffShift** + `TimeEntry` además de `WorkTask`.
- Minuta ligada a `shift_id`; offline RH fuera de GA hasta runbook explícito.

---

## Rodada 4 — Contratistas vs planta — M24 + RH

### Pregunta

Vigilancia y aseo a menudo son **proveedor** (outsourcing). ¿Cómo conviven **planta** y **contratistas** en RH sin mezclar obligaciones laborales?

### Posición CHRO

| Dimensión | Planta (`direct` / `management_company`) | Contratista (`vendor`) |
| --- | --- | --- |
| Expediente | Completo (contrato, afiliaciones, disciplinario) | Contrato marco proveedor + autorización individual mínima |
| Evaluación | Ciclos y rúbricas internas | **SLA contractual** + incidentes; evaluación del **proveedor** (NIT), no «empleado» fingido |
| App Campo | Marcación, turnos, tareas según política | Acceso **limitado**: tareas del contrato, sin expediente completo |
| Nómina | Export novedades a software nómina | Horas/OT para **factura proveedor** (enlace contable **M13**), no PILA del conjunto |

**Nota nomenclatura:** En catálogo integraciones, **M24** = WhatsApp. Este debate usa **RH-EXT contratistas** (personal vendor) enlazado a **M27** marketplace/proveedores cuando exista.

### Debate crítico

- **Administrador:** «Quiero una sola lista de guardias.»  
  **CHRO:** Lista unificada **operativa** sí; badge **Proveedor** y permisos distintos.
- **Legal:** Outsourcing vigilancia tiene régimen específico — **consultar abogado** antes de copy «cumplimos seguridad privada».

### Decisiones (borrador)

1. No crear `PerformanceReview` para `employment: vendor` individuo; sí `VendorScorecard` agregado.
2. Tareas y turnos pueden asignarse a vendor staff con `vendor_id` obligatorio.
3. Dashboard consejo: % cobertura turnos **sin** nombres de contratistas si política restringe.

### Crítico (3 bullets)

- Un export nómina que mezcla filas `vendor` con planta del conjunto es error PILA irrecuperable para el cliente.
- Lista única de guardias sin badge «Proveedor» engaña al admin sobre responsabilidad patronal real.
- `PerformanceReview` a contratista individual simula relación laboral que el proveedor NIT no reconoce.

### Decisión

- `PerformanceReview` solo planta; contratistas → `VendorScorecard` por `vendor_id`.
- Lista operativa unificada con badge y permisos App Campo reducidos.
- Horas vendor hacia factura/M13, nunca archivo PILA del conjunto.

---

## Rodada 5 — Límites legales: no liquidador PILA; export e integración

### Pregunta

¿Qué hace GestiaPH en **nómina y seguridad social** sin cruzar la línea a liquidador?

### Posición CHRO

| Sí hace GestiaPH | No hace GestiaPH |
| --- | --- |
| Registro horas, novedades (incapacidad, permisos **operativos**), anticipos/reembolsos workflow | Cálculo salario, prestaciones, retenciones |
| Carga/desprendibles **PDF** importados del proveedor nómina | Emisión nómina electrónica DIAN como liquidador |
| Export CSV/API **parametrizable** hacia Aleluya, Nómina Cloud, Siigo Nómina, etc. | Presentación **PILA** ante operador |
| Causación **asiento sugerido** post-import (debate CFO, **M13**) | Dictamen laboral |

```mermaid
flowchart LR
  subgraph gest [GestiaPH DB-B]
    TE[TimeEntry]
    LR[LeaveRequest]
    NV[Novedad export batch]
  end
  subgraph ext [Proveedor nómina CO]
    LIQ[Liquidación + PILA]
  end
  subgraph dbf [DB-F cierre]
    IMP[PayrollImportArtifact]
    REC[Reconciliación horas vs desprendible]
  end
  TE --> NV
  LR --> NV
  NV -->|export archivo| LIQ
  LIQ -->|import desprendible| IMP
  IMP --> REC
```

**Copy seguro es-CO:** *«Organizamos turnos, tareas y novedades; la liquidación legal de nómina y PILA es responsabilidad del empleador y su proveedor habilitado.»*

### Decisiones (borrador)

1. Pantalla RH con disclaimer permanente (misma familia que CFO fiscal).
2. Feature flag «integración nómina» off hasta partner CO definido.
3. Evento `payroll.export.generated` en outbox DB-B; reconciliación import en DB-F.

### Crítico (3 bullets)

- Copy «nómina integrada» sin partner CO certificado arrastra expectativa PILA igual que competencia SmartPH.
- Reconciliación horas en DB-F sin disclaimer CFO confunde export GestiaPH con liquidación legal.
- Feature flag nómina encendida en demo vende integración inexistente en contrato piloto.

### Decisión

- Disclaimer permanente en módulo RH (familia CFO fiscal).
- Integración nómina **off** hasta partner; gate **G-RH-PAYROLL-EXPORT** en `critico-consolidado`.
- Eventos `payroll.export.generated` (DB-B) y reconciliación import (DB-F) solo documentados en P4.

---

## Rodada 6 — Síntesis + correcciones aplicadas

### Must have (documentación RH antes de épica E5 ampliada)

| # | Requisito | Rodada |
| --- | --- | --- |
| 1 | `employment_type` + matriz funcional P-ADM / P-COP / P-CAM | 1, 4 |
| 2 | Tablero + agenda + trazabilidad tareas (spec datos DB-B) | 2 |
| 3 | Turnos + App Campo shells + enlace minuta M3 | 3 |
| 4 | Separación vendor vs planta + sin PILA | 4, 5 |
| 5 | GPS/check-in solo consentimiento Habeas | 6 (legal) |
| 6 | KPIs DB-B y DB-F documentados en producto | 2, 5 |
| 7 | Corrección [departamento-rh-recursos-humanos.md](../../product/departamento-rh-recursos-humanos.md) y [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md) | 6 |

### Correcciones aplicadas (CHRO → docs producto)

- Matriz funcional completa por perfil en ambos archivos producto.
- KPIs operativos (**DB-B**) y de cierre nómina/import (**DB-F**) con umbrales demo.
- Trazabilidad ubicación: **opt-in**, turno activo, registro auditoría; alineado debate-legal Habeas.
- Aclaración IDs **M24** integración vs **contratistas RH**.

### Won’t promise at GA RH

- Liquidador PILA integrado.
- Geolocalización continua fuera de turno.
- Evaluación 360 residente sobre vigilantes.
- Sustitución de software de nómina certificado.

### Crítico (3 bullets)

- Dos docs producto (DPT-05 + módulo personal) sin path canónico `modulo-personal-colaboradores.md` fracture merge CEO y catálogo M11.
- KPIs DB-B/DB-F en spec sin widgets M14 dejan narrativa RH invisible para Director comprador.
- Gates G-RH-* propuestos pero ausentes en `critico-consolidado` — documentación lista, programa no bloquea ventas.

### Decisión

- Path canónico: **`docs/product/modulo-personal-colaboradores.md`**; DPT-05 referencia cruzada.
- Matriz P-ADM/P-COP/P-CAM + KPI-RH-B01–B10 y F01–F07 publicados en producto.
- Registrar **G-RH-EVAL**, **G-RH-PAYROLL-EXPORT**, **G-DPA-GEO** en merge CEO wave C.

---

## Propuesta CHRO → Crítico (3 bullets)

1. **RH en dos olas:** Ola A (E5) = turnos, tareas M11, marcación QR, tablero; Ola B (post-E4) = expediente completo, evaluación, export nómina — sin prometer Ola B en contrato hasta gate **G-RH-EVAL** y **G-RH-PAYROLL-EXPORT**.
2. **Habeas primero:** Ningún geofence/GPS en producción sin política de conjunto firmada, toggle colaborador y checklist legal (réplica **G-DPA-BIO** para ubicación laboral **G-DPA-GEO**).
3. **Empleador explícito:** Todo staff con `employment_type` y NIT empleador en export; contratistas nunca en archivo PILA del conjunto.

### Decisión Crítico (respuesta programa)

| Bullet | Veredicto | Condición |
| --- | --- | --- |
| 1 | **Aceptado con reserva** | CMO no lista «evaluación desempeño» en homepage hasta P3 documentado |
| 2 | **Aceptado** | Legal añade **G-DPA-GEO** al consolidado; default off en tenant |
| 3 | **Aceptado** | CFO valida que export DB-F no se etiquete «nómina certificada» |

**Resultado:** Documentación RH apta para merge CEO; implementación sigue **bloqueada** sin mandato código ([ceo-orquestracao.md](../ceo-orquestracao.md)).

---

## Registro de reconciliación

| Fuente | Acción |
| --- | --- |
| CEO wave C | Path canónico `modulo-personal-colaboradores.md`; Crítico 3 bullets ×6 rodadas |
| Catálogo M1–M14 | M11 + M3 interfaces confirmadas |
| debate-legal | Habeas y minimización para marcación/GPS |
| debate-critic | Gates G-RH-* propuestos |

*Última redacción: worker CHRO wave C — 2026-12-08.*

---

---
title: Debate CHRO — Talento humano y operación RH (GestiaPH)
status: draft
locale: es-CO
rodadas: 6
participante_chro: Talento humano CO (rol de producto; no asesoría laboral vinculante)
references:
  - docs/product/departamento-rh-recursos-humanos.md
  - docs/product/modulo-personal-colaboradores.md
  - docs/product/mercado-inicial-colombia.md
  - docs/programa/debates/debate-legal.md
  - docs/programa/debates/debate-critic.md
  - docs/programa/catalogo-modulos.md
last_updated: 2026-12-08
sync: wave-c
run_id: run_977cafea0571
---

# Debate CHRO — RH empresa administradora y empleados del conjunto (6 rodadas)

**Aviso legal:** Este documento es **debate de producto**. **No constituye asesoría laboral, de seguridad social ni dictamen sobre PILA, contratación o outsourcing.** Flujos disciplinarios, horas extra, vigilancia outsourced y nómina deben **validarse con abogado laboral colombiano** y proveedor de nómina habilitado antes de copy comercial o SLA.

**Postura CHRO en todas las rodadas:** GestiaPH es **software de operación PH** con módulo **M11** (mantenimiento/órdenes staff), núcleo RH en **DPT-05** y **App Campo** (`PWA Campo` / futura nativa). El producto ofrece **expediente, turnos, tablero, trazabilidad operativa y export**; **no** liquida nómina ni presenta PILA.

**Formato por rodada:** postura CHRO → **Crítico (3 bullets, simulado)** → **decisión**. Fuente canónica debates: `docs/programa/debates/debate-*.md`.

**Convención IDs (evitar colisión con integraciones):**

| Referencia debate CHRO | Significado | ID catálogo programa |
| --- | --- | --- |
| **RH-M3** | Minuta y bitácora de vigilancia ligada a `staff_id` y turno | **M3** Portería |
| **RH-M11** | Órdenes de trabajo, checklist cuadrilla | **M11** Mantenimiento |
| **RH-EXT contratistas** | Personal `employment: vendor`, OT por proveedor | Marketplace **M27** + RH (no es **M24** WhatsApp) |

```mermaid
flowchart TD
  subgraph adm [Empresa administradora]
    DRH[Coordinador RH P-COP]
    DRH -->|asignación multi-sede| ST[StaffMember]
  end
  subgraph conj [Copropiedad]
    ADM[Administrador PH P-ADM]
    ADM --> ST
    ST --> T[Turnos + marcación]
    ST --> TB[Tablero tareas]
    T --> M3[RH-M3 minuta guardias]
    TB --> M11[RH-M11 órdenes]
  end
  subgraph campo [App Campo P-CAM]
    P[Portería]
    S[Staff aseo/mantenimiento]
    P --> M3
    S --> M11
  end
  ST --> EXP[Export novedades nómina externa]
  EXP -.->|no PILA en GestiaPH| PILA[Proveedor nómina CO]
```

---

## Rodada 1 — RH empresa administradora vs empleados directos del conjunto

### Pregunta

¿Un solo módulo RH sirve tanto a la **empresa administradora** (nómina central, cuadrillas en N conjuntos) como a los **empleados directos del conjunto** (vigilancia/aseo contratados por la copropiedad)?

### Posición CHRO

| Tema | Tesis | Riesgo si se mezcla mal |
| --- | --- | --- |
| Empleador legal | El **empleador** (NIT que paga SS y firma contrato) define expediente, políticas y export nómina. Puede ser **copropiedad** o **administradora**, nunca ambos en el mismo contrato activo sin trazabilidad. | Mezclar afiliaciones y contratos → sanciones MinTrabajo / auditoría interna |
| `employment_type` | `direct` (conjunto), `management_company` (administradora), `vendor` (proveedor) — **obligatorio** en cada `StaffMember` | Evaluar empleado interno con KPI de proveedor o viceversa |
| RBAC | **P-ADM** opera RH del `coproperty_id` activo; **P-COP** (coordinador RH administradora) ve portfolio con RLS + contrato SaaS | Filtración de salud/disciplina entre conjuntos |
| Copropietario | **Sin** acceso a expediente laboral individual; solo **agregados** para consejo/asamblea (rotación, cobertura turnos) si política lo permite | Rating público de vigilantes por residentes → conflicto y demanda |

### Contrapuntos (producto / ingeniería)

- **Producto:** «Un directorio único simplifica demo.»  
  **CHRO:** Un directorio **visual** puede unificarse; el **empleador** y `coproperty_id` de asignación deben ser explícitos en cada fila.
- **Ingeniería:** «¿Multi-tenant a nivel administradora?»  
  **CHRO:** Sí: `management_company_id` + `StaffAssignment` por sede; exports nómina **por NIT empleador**, no por conjunto solo.

### Decisiones (borrador)

1. Modelo `StaffMember` + `StaffAssignment` + `employment_type` como en [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md).
2. UI es-CO: etiquetas **«Empleado del conjunto»** vs **«Colaborador administradora»** vs **«Personal de proveedor»**.
3. **No** prometer «nómina unificada administradora + conjunto» sin definir NIT emisor en parametrización.

### Crítico (3 bullets)

- RH «portfolio» sin segregación de salud/disciplina entre `coproperty_id` es incidente Habeas y venta tóxica a administradoras.
- Outsourcing vigilancia vs empleado directo sin dictamen laboral convierte copy demo en responsabilidad solidaria del SaaS.
- Rol `P-COP` ambiguo (`director` genérico vs RH) rompe RBAC antes de existir `hr_coordinator`.

### Decisión

- **Sí** directorio unificado con `employment_type` + NIT empleador en cada fila; exports por empleador.
- UI es-CO con tres etiquetas de vínculo (conjunto / administradora / proveedor).
- Rol **`hr_coordinator`** documentado para P2; hasta entonces `director` + permiso RH explícito en matriz DPT-05.

---

## Rodada 2 — Taskboard, agenda, evaluación y trazabilidad (requisito usuario)

### Pregunta

Competencia (Edifia, SmartPH) ofrece tablero y tareas; el mercado pide **evaluación de desempeño** y **trazabilidad**. ¿Qué es MVP vs diferenciador?

### Posición CHRO

| Capacidad | MVP (P1–P2) | Diferenciador (P3) |
| --- | --- | --- |
| **Tablero de tareas** | Kanban por estados; origen manual, PQRS, orden M11, checklist turno | Tareas desde MQTT con auditoría |
| **Agenda** | Turnos + tareas con hora; TZ Bogotá | ICS export |
| **Trazabilidad** | `TaskActivity`, comentarios, fotos, quién cambió estado | Timeline unificado turno + minuta + tareas |
| **Evaluación** | Ciclos + rúbricas por rol; supervisor → cierre admin | KPI automático parcial (sin sustituir juicio humano) |

**Requisito usuario (entrevistas programa):** «Saber quién hizo qué y cuándo» en portería y mantenimiento — alineado a shell **DB-B** (`work_task`, eventos workforce).

### Debate crítico

- **Marketing:** «Evaluación 360 con residentes.»  
  **CHRO:** **Rechazado** para vigilancia; solo supervisor y métricas objetivas del sistema.
- **Legal (ref. debate-legal):** Trazabilidad ≠ prueba judicial laboral; conservación y acceso a expediente bajo Ley 1581.

### Decisiones (borrador)

1. Estados tareas es-CO: *Por hacer · En curso · En revisión · Hecho · Bloqueado*.
2. Evaluación: obligatorio **cierre humano**; KPIs solo **insumo** a rúbrica.
3. Auditoría: todo acceso a expediente RH y export registra actor + timestamp.

### Crítico (3 bullets)

- Empaquetar taskboard + evaluación + MQTT en P0 destruye narrativa portería y retrasa E1 sin valor residente.
- Sin wireframes de evaluación, el tablero se vende como «control total del empleado» — riesgo laboral y sindical.
- Prometer evaluación en landing sin **G-RH-EVAL** repite el patrón «soma competidores» del debate critic R1.

### Decisión

- P1–P2: tablero, agenda, trazabilidad `TaskActivity`; evaluación formal en **P3**.
- Cierre humano obligatorio; KPIs solo insumo a rúbrica.
- Gate **G-RH-EVAL** antes de copy comercial con «evaluación de desempeño».

---

## Rodada 3 — Turnos portería/aseo/mantenimiento — M11 + App Campo

### Pregunta

¿Cómo se programan turnos y se ejecutan en **App Campo** sin confundir sesión portería (`M3`) con staff (`M11`)?

### Posición CHRO

| Rol | Superficie | Funciones turno |
| --- | --- | --- |
| Vigilancia / portería | PWA Campo shell **portería** | Turno activo, minuta (**RH-M3**), marcación, checklist rondas |
| Aseo / mantenimiento | PWA Campo shell **staff** | Turno, órdenes **M11**, marcación, fotos evidencia |
| Supervisor | Web | Plantillas semanales, festivos CO, sustituciones, alertas huecos |

**UX-D6 (debate CPO):** un instalable, **cambio de rol con PIN**; `staff_id` único atraviesa M3 y M11.

```mermaid
sequenceDiagram
  participant Sup as Supervisor web
  participant API as GestiaPH API
  participant App as App Campo P-CAM
  Sup->>API: Publica StaffShift
  API->>App: Push cambio turno
  App->>API: TimeEntry clock_in
  App->>API: Bitácora / orden M11
  App->>API: TimeEntry clock_out
  API->>API: StaffKpiSnapshot DB-B
```

### Decisiones (borrador)

1. Turno sin `clock_in` opcional según política conjunto; alerta **no** bloqueo legal automático.
2. Minuta siempre ligada a `shift_id` cuando hay turno programado.
3. Offline portería: outbox documentado en roadmap; no prometer GA offline en RH.

### Crítico (3 bullets)

- Tablet portería sin re-auth PIN al cambiar shell deja visitantes y minuta expuestos a perfil staff (violación mínimo privilegio).
- E5 etiquetado solo «M11 tareas» sin turnos obliga a Excel paralelo — la demo RH pierde credibilidad frente a Edifia.
- Offline portería prometido antes de outbox documentado genera marcaciones huérfanas y disputas horas extra.

### Decisión

- UX-D6: switch portería/staff con **PIN**; `staff_id` único en M3 y M11.
- E5 incluye **StaffShift** + `TimeEntry` además de `WorkTask`.
- Minuta ligada a `shift_id`; offline RH fuera de GA hasta runbook explícito.

---

## Rodada 4 — Contratistas vs planta — M24 + RH

### Pregunta

Vigilancia y aseo a menudo son **proveedor** (outsourcing). ¿Cómo conviven **planta** y **contratistas** en RH sin mezclar obligaciones laborales?

### Posición CHRO

| Dimensión | Planta (`direct` / `management_company`) | Contratista (`vendor`) |
| --- | --- | --- |
| Expediente | Completo (contrato, afiliaciones, disciplinario) | Contrato marco proveedor + autorización individual mínima |
| Evaluación | Ciclos y rúbricas internas | **SLA contractual** + incidentes; evaluación del **proveedor** (NIT), no «empleado» fingido |
| App Campo | Marcación, turnos, tareas según política | Acceso **limitado**: tareas del contrato, sin expediente completo |
| Nómina | Export novedades a software nómina | Horas/OT para **factura proveedor** (enlace contable **M13**), no PILA del conjunto |

**Nota nomenclatura:** En catálogo integraciones, **M24** = WhatsApp. Este debate usa **RH-EXT contratistas** (personal vendor) enlazado a **M27** marketplace/proveedores cuando exista.

### Debate crítico

- **Administrador:** «Quiero una sola lista de guardias.»  
  **CHRO:** Lista unificada **operativa** sí; badge **Proveedor** y permisos distintos.
- **Legal:** Outsourcing vigilancia tiene régimen específico — **consultar abogado** antes de copy «cumplimos seguridad privada».

### Decisiones (borrador)

1. No crear `PerformanceReview` para `employment: vendor` individuo; sí `VendorScorecard` agregado.
2. Tareas y turnos pueden asignarse a vendor staff con `vendor_id` obligatorio.
3. Dashboard consejo: % cobertura turnos **sin** nombres de contratistas si política restringe.

### Crítico (3 bullets)

- Un export nómina que mezcla filas `vendor` con planta del conjunto es error PILA irrecuperable para el cliente.
- Lista única de guardias sin badge «Proveedor» engaña al admin sobre responsabilidad patronal real.
- `PerformanceReview` a contratista individual simula relación laboral que el proveedor NIT no reconoce.

### Decisión

- `PerformanceReview` solo planta; contratistas → `VendorScorecard` por `vendor_id`.
- Lista operativa unificada con badge y permisos App Campo reducidos.
- Horas vendor hacia factura/M13, nunca archivo PILA del conjunto.

---

## Rodada 5 — Límites legales: no liquidador PILA; export e integración

### Pregunta

¿Qué hace GestiaPH en **nómina y seguridad social** sin cruzar la línea a liquidador?

### Posición CHRO

| Sí hace GestiaPH | No hace GestiaPH |
| --- | --- |
| Registro horas, novedades (incapacidad, permisos **operativos**), anticipos/reembolsos workflow | Cálculo salario, prestaciones, retenciones |
| Carga/desprendibles **PDF** importados del proveedor nómina | Emisión nómina electrónica DIAN como liquidador |
| Export CSV/API **parametrizable** hacia Aleluya, Nómina Cloud, Siigo Nómina, etc. | Presentación **PILA** ante operador |
| Causación **asiento sugerido** post-import (debate CFO, **M13**) | Dictamen laboral |

```mermaid
flowchart LR
  subgraph gest [GestiaPH DB-B]
    TE[TimeEntry]
    LR[LeaveRequest]
    NV[Novedad export batch]
  end
  subgraph ext [Proveedor nómina CO]
    LIQ[Liquidación + PILA]
  end
  subgraph dbf [DB-F cierre]
    IMP[PayrollImportArtifact]
    REC[Reconciliación horas vs desprendible]
  end
  TE --> NV
  LR --> NV
  NV -->|export archivo| LIQ
  LIQ -->|import desprendible| IMP
  IMP --> REC
```

**Copy seguro es-CO:** *«Organizamos turnos, tareas y novedades; la liquidación legal de nómina y PILA es responsabilidad del empleador y su proveedor habilitado.»*

### Decisiones (borrador)

1. Pantalla RH con disclaimer permanente (misma familia que CFO fiscal).
2. Feature flag «integración nómina» off hasta partner CO definido.
3. Evento `payroll.export.generated` en outbox DB-B; reconciliación import en DB-F.

### Crítico (3 bullets)

- Copy «nómina integrada» sin partner CO certificado arrastra expectativa PILA igual que competencia SmartPH.
- Reconciliación horas en DB-F sin disclaimer CFO confunde export GestiaPH con liquidación legal.
- Feature flag nómina encendida en demo vende integración inexistente en contrato piloto.

### Decisión

- Disclaimer permanente en módulo RH (familia CFO fiscal).
- Integración nómina **off** hasta partner; gate **G-RH-PAYROLL-EXPORT** en `critico-consolidado`.
- Eventos `payroll.export.generated` (DB-B) y reconciliación import (DB-F) solo documentados en P4.

---

## Rodada 6 — Síntesis + correcciones aplicadas

### Must have (documentación RH antes de épica E5 ampliada)

| # | Requisito | Rodada |
| --- | --- | --- |
| 1 | `employment_type` + matriz funcional P-ADM / P-COP / P-CAM | 1, 4 |
| 2 | Tablero + agenda + trazabilidad tareas (spec datos DB-B) | 2 |
| 3 | Turnos + App Campo shells + enlace minuta M3 | 3 |
| 4 | Separación vendor vs planta + sin PILA | 4, 5 |
| 5 | GPS/check-in solo consentimiento Habeas | 6 (legal) |
| 6 | KPIs DB-B y DB-F documentados en producto | 2, 5 |
| 7 | Corrección [departamento-rh-recursos-humanos.md](../../product/departamento-rh-recursos-humanos.md) y [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md) | 6 |

### Correcciones aplicadas (CHRO → docs producto)

- Matriz funcional completa por perfil en ambos archivos producto.
- KPIs operativos (**DB-B**) y de cierre nómina/import (**DB-F**) con umbrales demo.
- Trazabilidad ubicación: **opt-in**, turno activo, registro auditoría; alineado debate-legal Habeas.
- Aclaración IDs **M24** integración vs **contratistas RH**.

### Won’t promise at GA RH

- Liquidador PILA integrado.
- Geolocalización continua fuera de turno.
- Evaluación 360 residente sobre vigilantes.
- Sustitución de software de nómina certificado.

### Crítico (3 bullets)

- Dos docs producto (DPT-05 + módulo personal) sin path canónico `modulo-personal-colaboradores.md` fracture merge CEO y catálogo M11.
- KPIs DB-B/DB-F en spec sin widgets M14 dejan narrativa RH invisible para Director comprador.
- Gates G-RH-* propuestos pero ausentes en `critico-consolidado` — documentación lista, programa no bloquea ventas.

### Decisión

- Path canónico: **`docs/product/modulo-personal-colaboradores.md`**; DPT-05 referencia cruzada.
- Matriz P-ADM/P-COP/P-CAM + KPI-RH-B01–B10 y F01–F07 publicados en producto.
- Registrar **G-RH-EVAL**, **G-RH-PAYROLL-EXPORT**, **G-DPA-GEO** en merge CEO wave C.

---

## Propuesta CHRO → Crítico (3 bullets)

1. **RH en dos olas:** Ola A (E5) = turnos, tareas M11, marcación QR, tablero; Ola B (post-E4) = expediente completo, evaluación, export nómina — sin prometer Ola B en contrato hasta gate **G-RH-EVAL** y **G-RH-PAYROLL-EXPORT**.
2. **Habeas primero:** Ningún geofence/GPS en producción sin política de conjunto firmada, toggle colaborador y checklist legal (réplica **G-DPA-BIO** para ubicación laboral **G-DPA-GEO**).
3. **Empleador explícito:** Todo staff con `employment_type` y NIT empleador en export; contratistas nunca en archivo PILA del conjunto.

### Decisión Crítico (respuesta programa)

| Bullet | Veredicto | Condición |
| --- | --- | --- |
| 1 | **Aceptado con reserva** | CMO no lista «evaluación desempeño» en homepage hasta P3 documentado |
| 2 | **Aceptado** | Legal añade **G-DPA-GEO** al consolidado; default off en tenant |
| 3 | **Aceptado** | CFO valida que export DB-F no se etiquete «nómina certificada» |

**Resultado:** Documentación RH apta para merge CEO; implementación sigue **bloqueada** sin mandato código ([ceo-orquestracao.md](../ceo-orquestracao.md)).

---

## Registro de reconciliación

| Fuente | Acción |
| --- | --- |
| CEO wave C | Path canónico `modulo-personal-colaboradores.md`; Crítico 3 bullets ×6 rodadas |
| Catálogo M1–M14 | M11 + M3 interfaces confirmadas |
| debate-legal | Habeas y minimización para marcación/GPS |
| debate-critic | Gates G-RH-* propuestos |

*Última redacción: worker CHRO wave C — 2026-12-08.*