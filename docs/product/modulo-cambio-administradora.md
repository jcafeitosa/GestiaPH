---
title: Módulo — Cambio de administradora (traspaso de copropiedad)
status: accepted
locale_producto: es-CO
module_id: M31
capa: B-C
prioridad_demo: P2
gates: G-LEGAL-OPS, G-MIGRATION-ADMIN
---

# Traspaso de copropiedad entre administradoras

Permite que una **copropiedad** (`coproperty_id` estable) cambie de **empresa administradora** (`management_company_id`) **dentro de GestiaPH**, con **consentimiento explícito de tres actores** y **migración completa** de la información operativa, legal y financiera del conjunto, sin exigir re-export manual ni segundo software.

## Tres partes del consentimiento

| Parte | Rol | Quién firma / acepta en UI | Puede iniciar |
| --- | --- | --- | --- |
| **1 — Copropiedad** | Titular del dato y del contrato PH | Presidente consejo + administrador PH (política configurable) o acta de asamblea adjunta | **Sí** |
| **2 — Administradora saliente** | Deja de gestionar el conjunto | Representante legal / usuario `director` o `admin_ph` con permiso traspaso | No (solo confirma o rechaza) |
| **3 — Administradora entrante** | Asume la gestión | Representante legal / `director` con permiso onboarding | **Sí** (invitación + aceptación conjunto) |

**GestiaPH** facilita el flujo, auditoría y corte técnico; **no sustituye** contrato mercantil entre copropiedad y administradoras ni asesoría legal.

```mermaid
sequenceDiagram
  participant COP as Copropiedad
  participant OUT as Admin saliente
  participant IN as Admin entrante
  participant SYS as GestiaPH
  COP->>SYS: Inicia traspaso o aprueba invitación
  SYS->>OUT: Solicitud consentimiento salida
  SYS->>IN: Solicitud consentimiento entrada
  OUT-->>SYS: Acepta / Rechaza
  IN-->>SYS: Acepta / Rechaza
  COP-->>SYS: Confirma acta / plazos
  SYS->>SYS: Precorte checklist + fecha corte
  SYS->>SYS: Migración atómica L2
  SYS->>OUT: Revoca acceso L2 (retención auditoría export)
  SYS->>IN: Acceso pleno L2
```

## Estados del proceso (es-CO)

| Estado | Descripción |
| --- | --- |
| `borrador` | Un actor armó la solicitud; faltan datos |
| `pendiente_saliente` | Esperando administradora **actual** |
| `pendiente_entrante` | Esperando administradora **nueva** |
| `pendiente_conjunto` | Falta confirmación copropiedad / acta |
| `programado` | Tres OK; fecha de corte futura |
| `en_migración` | Job técnico (ventana corta; solo lectura conjunto) |
| `completado` | `management_company_id` actualizado; nueva admin opera |
| `rechazado` / `cancelado` | Sin cambio de vínculo |

**Paralelo:** ningún estado `completado` sin **tres** registros de consentimiento con timestamp, usuario, IP y versión de términos.

### Máquina técnica (inglês, API / jobs)

Flujo obligatorio **G-MIGRATION-ADMIN** (debate CCS DPT-17). UI es-CO puede etiquetar en paralelo la tabla anterior.

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> BLOCKED_CONSENT: falta tripartito
  BLOCKED_CONSENT --> DATA_EXPORT: triple consent OK
  DATA_EXPORT --> FISCAL_CUT: inventario validado
  FISCAL_CUT --> PAYMENT_HANDOFF: período fiscal cerrado
  PAYMENT_HANDOFF --> RLS_SWITCH: Wompi titular actualizado
  RLS_SWITCH --> ACTIVE: go-live
  ACTIVE --> [*]
  DATA_EXPORT --> DISPUTE: conflicto datos
  DISPUTE --> DATA_EXPORT: resuelto
```

| Estado técnico | Bloqueo | Owner |
| --- | --- | --- |
| `BLOCKED_CONSENT` | Sin avance | CS + Legal |
| `DATA_EXPORT` | Inventario 7 ítems | CS + admin saliente/entrante |
| `FISCAL_CUT` | Asientos / período | CFO |
| `PAYMENT_HANDOFF` | Sin `RLS_SWITCH` | CS + CTO (Wompi) |
| `RLS_SWITCH` | Cutover `management_company_id` | CTO + war room CS |

Detalle RLS y campos: [blueprint-tenant-rls.md](../architecture/blueprint-tenant-rls.md).

### Checklist migración (7 ítems)

| # | Ítem | Notas RLS |
| --- | --- | --- |
| 1 | Unidades y coeficientes | Sin cambiar `coproperty_id` |
| 2 | Copropietarios / residentes / contactos | PII bajo mismo conjunto |
| 3 | PQRS abiertos + histórico acordado | Saliente solo lectura post-corte operativo |
| 4 | Cartera a fecha T0 | `fiscal_period.closed_at` |
| 5 | Documentos (actas, reglamento, pólizas) | Repositorio por conjunto |
| 6 | Usuarios portería / empleados | Revocar tokens saliente en `RLS_SWITCH` |
| 7 | IoT / MQTT | Rotación credenciales por conjunto |

## Qué migra (alcance «completo»)

Todo lo atado a **`coproperty_id`**, preservando historial y trazabilidad:

| Dominio | Módulos | Regla |
| --- | --- | --- |
| Directorio | M1 | Unidades, coeficientes, residentes, censos M18 |
| Operación | M3–M7, M21 | PQRS, visitantes, reservas, paquetería, incidentes |
| Comunicaciones | M6, M20 | Avisos, programación cartelería |
| Cartera y pagos | M8, M9 | Saldos, historial, acuerdos; **sin** duplicar cobros en corte |
| Contabilidad | M13 | Libro, comprobantes, período abierto **cerrado o cortado** según política contador |
| Personal | M11, DPT-05 | Colaboradores **del conjunto** (employment direct); reasignación employer si aplica |
| Jurídico | M22 | Expedientes abiertos y contratos vigentes del conjunto |
| Proveedores | M24 | Directorio y evaluaciones |
| Patrimonio / seguros | M23, M26 | Activos, pólizas |
| Convivencia | M25 | Manual, comparendos |
| Documentos | M16 | Repositorio |
| Marketplace local | M30, M29 (scope sede) | Catálogo aprobado; campañas **locales** |
| Vitrine opt-in | M27 | Opt-ins ligados al NIT proveedor, no a admin saliente |
| IoT / acceso | M12 | Dispositivos, credenciales MQTT (reprovision entrante) |
| Config / plantillas | M2 | Roles, feature flags, plantillas replicables |

**No migra** entre administradoras (permanece solo en saliente como export legal opcional):

- KPIs **agregados portfolio** de la admin saliente (DB-A) que mezclen otras copropiedades.
- Licencia SaaS facturada (sigue siendo contrato L1 de cada admin).
- Credenciales de usuarios que **solo** tenían rol en admin saliente para **otras** sedes.

## Corte contable y fiscal (Colombia)

| Tema | Postura producto |
| --- | --- |
| Cierre período | Obligatorio **bloqueo de asientos** en fecha corte acordada (contador P-CON de ambas partes o único designado en acta) |
| DIAN / FE | NIT facturador del conjunto **no cambia** con el traspaso de admin; validar con contador antes de corte |
| NIIF | Paquete de traspaso: balance de apertura bajo nueva admin + nota explicativa en acta |
| Cartera en tránsito | Pagos en vuelo Wompi se reconcilian al `coproperty_id`; webhook idempotente |

Gate **G-FISC** y **G-LEGAL-OPS** antes de prometer «cero pérdida de datos».

## Experiencia por shell (L1 / L2)

| Actor | UI |
| --- | --- |
| Copropiedad | Asistente «Cambio de administradora» en `/admin` → checklist, subir acta PDF, ver estado tres bandejas |
| Admin saliente | Centro de traspasos en `/director` → cola salientes; **lectura** post-corte **30 días** (documentos + PQRS cerrados; gate **G-LEGAL-OPS** confirma plazo) |
| Admin entrante | Invitaciones en `/director` + preview «lo que recibirán» antes de aceptar |
| Consejo | Vista DB-D (fase 2): solo aprobación si política exige |

Integración [M28 directorio administradoras licenciadas](modulo-directorio-administradoras-licenciadas.md): la entrante puede originarse desde ficha M28 + flujo M31.

## Seguridad y multi-tenant

- Durante `en_migración`: conjunto en **modo mantenimiento** (apps residente: mensaje es-CO, lectura cartera permitida).
- **RLS:** tras `completado`, `management_company_id` del conjunto apunta a entrante; policies saliente pierden SELECT/WRITE en ese `coproperty_id`.
- **Auditoría:** log inmutable del traspaso (quién consintió, qué paquetes, duración job).
- **Rollback:** solo si falla job **antes** de commit; si falla después, playbook manual support (no prometer automático en v1).

## Consentimiento — contenido mínimo (UI)

Cada parte ve checklist es-CO distinto:

1. **Saliente:** confirma entrega de información, plazo de revocación de acceso, export opcional; **revoca tokens [M38](modulo-google-workspace-conjunto.md)** L1/L2 del conjunto según modo A–D.
2. **Entrante:** acepta recepción de datos, SLA de continuidad operativa, plan capacitación.
3. **Conjunto:** ratifica decisión institucional, fecha corte, designación contador de transición.

Términos versionados; gate **G-MIGRATION-ADMIN**.

## Épica ingeniería (post gate 4)

| Fase | Entregable |
| --- | --- |
| Doc | Este spec + [wireframes J16](../programa/wireframes-texto-m31-traspaso-administradora.md) + [acta tipo G-MIGRATION-ADMIN](../programa/acta-tipo-traspaso-administradora.md) + [modelo-clientes-dashboards](../programa/modelo-clientes-dashboards-integrados.md) |
| E1+ | API `administradora_transfer` — solicitud, consent, job migración |
| E4 | Extensión cierre período en corte |

## Crítico

| Riesgo | Mitigación |
| --- | --- |
| Traspaso sin acta real | Adjunto obligatorio o checklist «consultar abogado» |
| Dos admins con write simultáneo | Ventana `en_migración` + lock |
| Fuga datos entre L1 | Solo `coproperty_id` scope; tests fuga CI en E1 |
| Residente pierde acceso | `unit_id` unchanged; apps siguen igual |

## Referencias

- [Blueprint tenant / RLS](../architecture/blueprint-tenant-rls.md)
- [Playbook onboarding CS](../programa/playbook-onboarding-cliente.md)
- [Empresa administradora](modulo-empresa-administradora.md)
- [Gestión jurídica](modulo-gestion-juridica.md)
- [Directorio M28](modulo-directorio-administradoras-licenciadas.md)
- [Modelo clientes y dashboards](../programa/modelo-clientes-dashboards-integrados.md)
- [Cambio de contador y de abogado](modulo-cambio-contador-abogado.md)


---

---
title: Módulo M31 — Cambio de administradora (traspaso)
status: draft
locale_producto: es-CO
---

# M31 — Cambio de administradora (traspaso)

Proceso **gobernado** para transferir la operación de una **copropiedad** de una **administradora saliente** a una **entrante**, con **consentimiento tripartito** y trazabilidad auditable. Alineado a [blueprint tenant/RLS](../architecture/blueprint-tenant-rls.md).

## Actores y consentimiento tripartito

| Actor | Consentimiento | Evidencia mínima |
| --- | --- | --- |
| **Conjunto** (consejo o asamblea según estatutos) | Aprueba cambio y proveedor entrante | Acta / decisión con fecha y quórum |
| **Administradora saliente** | Acepta cierre de mandato y ventana de exportación | Carta o check-out digital firmada |
| **Administradora entrante** | Acepta recepción de datos y responsabilidades | Orden de servicio + usuario owner activo |

Sin los **tres** consentimientos registrados, el caso M31 permanece en `BLOCKED_CONSENT`.

## Máquina de estados (caso M31)

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> BLOCKED_CONSENT: falta tripartito
  BLOCKED_CONSENT --> DATA_EXPORT: triple consent OK
  DATA_EXPORT --> FISCAL_CUT: inventario validado
  FISCAL_CUT --> PAYMENT_HANDOFF: período fiscal cerrado
  PAYMENT_HANDOFF --> RLS_SWITCH: Wompi titular actualizado
  RLS_SWITCH --> ACTIVE: go-live
  ACTIVE --> [*]
  DATA_EXPORT --> DISPUTE: conflicto datos
  DISPUTE --> DATA_EXPORT: resuelto
```

## Checklist migración de datos

| # | Ítem | Responsable | Notas RLS |
| --- | --- | --- | --- |
| 1 | Inventario de unidades y coeficientes | Saliente → Entrante | Lectura conjunto; sin cambiar `coproperty_id` |
| 2 | Copropietarios / residentes / contactos | Saliente exporta; entrante importa | PII bajo mismo `coproperty_id` |
| 3 | PQRS abiertos y histórico acordado | CS + entrante | Saliente solo lectura post-corte operativo |
| 4 | Cartera y saldos a fecha de corte | CFO track + administradoras | Congelar en `fiscal_period.closed_at` |
| 5 | Documentos (actas, reglamento, pólizas) | Legal + conjunto | Repositorio por `coproperty_id` |
| 6 | Usuarios y roles portería / empleados | Entrante | Revocar tokens saliente en `RLS_SWITCH` |
| 7 | Integraciones IoT / MQTT | CTO track | Rotación credenciales por conjunto |

## Corte fiscal

- Fecha **T0** acordada en acta; ninguna transacción de cartera con efecto anterior a T0 se edita tras cierre.
- `fiscal_period` de la copropiedad: `closed_at = T0`; períodos abiertos solo bajo workflow Legal+CFO (excepción documentada).
- Reportes de salida: estado de cartera a T0, listado de paz y salvos pendientes.

## Wompi — titular del comercio

Un comercio Wompi está ligado a **`coproperty_id`**, no a `management_company_id`.

| Fase | Acción |
| --- | --- |
| Pre-handoff | Conjunto confirma titular legal del comercio (NIT del conjunto o delegado según contrato). |
| Handoff | Actualizar beneficiario / cuenta de desembolso según [checklist Wompi](../integrations/checklist-onboarding-wompi-coproperty.md); ventana sin cobros en línea si hay cambio de MID. |
| Post-handoff | Prueba de cobro $1 y conciliación; CS firma **PAYMENT_HANDOFF** en el caso M31. |

## Cambio de `management_company_id` (RLS)

1. Hasta `FISCAL_CUT`: `coproperty.management_company_id` = saliente; entrante acceso staging/import.
2. En `RLS_SWITCH`: actualizar `coproperty.management_company_id` → entrante; registrar fila en `coproperty_management_history`.
3. Revocar membresías L1 de saliente para ese `coproperty_id`; activar políticas RLS de entrante (ver blueprint).

## Gobernanza — G-MIGRATION-ADMIN

Plantilla de gobierno transversal (no ticket único de CS):

| Hito | Legal | CFO | CTO |
| --- | --- | --- | --- |
| Triple consent | Valida acta | — | — |
| DATA_EXPORT | Retención PII | — | Export seguro |
| FISCAL_CUT | — | Cierra período | — |
| PAYMENT_HANDOFF | Contrato pagos | Conciliación | Webhooks |
| RLS_SWITCH | — | — | Cutover + rollback plan |

## Wireframes (texto)

Detalle de pantallas: [wireframes M31](../programa/wireframes-texto-m31-traspaso-administradora.md).

## CS

Playbook unificado: [playbook-onboarding-cliente.md](../programa/playbook-onboarding-cliente.md) — sección **M31 / traspaso**.

---

---
title: Módulo M31 — Cambio de administradora (traspaso)
status: accepted
locale_producto: es-CO
modulo: M31
gate: G-MIGRATION-ADMIN
---

# M31 — Cambio de administradora

Traspaso de la gestión de una **copropiedad** de una **empresa administradora** saliente a una entrante, con **consentimiento tripartito** (administradora saliente, administradora entrante, representante legal de la copropiedad).

UI y comunicaciones al cliente: **es-CO** ([glossario-es-co.md](glossario-es-co.md)).

## Objetivos

- Continuidad operativa (portería, PQRS, reservas).
- Integridad de **cartera** y **paz y salvo** en la **fecha de corte**.
- Aislamiento multi-tenant correcto tras el cambio (**RLS** + `management_company_id`).

## Actores

| Actor | Rol en M31 |
| --- | --- |
| Administradora saliente | Entrega export, co-visibilidad read-only acotada |
| Administradora entrante | Import, operación write post-corte |
| Representante legal copropiedad | Firma consentimiento tripartito |
| CCS GestiaPH | Checklist, comunicación, hypercare |
| Legal / CFO / CTO (interno) | Gate G-MIGRATION-ADMIN |

## Modelo de datos (blueprint — referencia)

No implementar en este documento; alinear diseño de esquema y políticas con:

| Entidad / campo | Uso |
| --- | --- |
| `coproperty_id` | Tenant operativo; **todas** las filas de negocio llevan este identificador. |
| `management_company_id` | Empresa administradora licenciada (M28) que gestiona la copropiedad; **nullable** solo en modalidad P-AUTO. |
| `coproperty.management_company_id` | Se actualiza **una vez**, en el instante de corte, tras G-MIGRATION-ADMIN. |
| `user_coproperty_membership` | Usuarios (portería, admin PH) ligados a `coproperty_id`; usuarios corporativos ligados a `management_company_id` + conjunto de PH permitidas. |
| `migration_admin_request` | Expediente M31: estados, fechas, firmas, hashes de export/import. |

### Alineación RLS (principios)

1. **Predicado base:** `current_setting('app.coproperty_id')` o membership equivalente — ninguna lectura/escritura sin `coproperty_id` autorizado.
2. **Rol corporativo administradora:** políticas adicionales que restringen filas donde `coproperty.management_company_id = app.management_company_id` **y** `coproperty_id` ∈ memberships del usuario.
3. **Ventana M31 — saliente:** políticas temporales **SELECT** solo, mismas filas que antes del anuncio de traspaso; revocación automática al cierre de co-visibilidad (máx. 7 días calendario recomendado).
4. **Ventana M31 — entrante:** **INSERT/UPDATE** permitidos tras corte; saliente sin **UPDATE/DELETE**.
5. **Post-traspaso:** auditoría obligatoria: `old_management_company_id`, `new_management_company_id`, `cutover_at`, `actor_user_id`.

```mermaid
stateDiagram-v2
  [*] --> draft: Solicitud M31
  draft --> tripartite_pending: Legal
  tripartite_pending --> scheduled: G-MIGRATION-ADMIN
  scheduled --> read_only_saliente: T-7 co-visibilidad
  read_only_saliente --> cutover: Fecha/hora corte
  cutover --> hypercare: Switch management_company_id
  hypercare --> closed: 14 días
  scheduled --> cancelled: Rollback
```

## Consentimiento tripartito

Documento mínimo (plantilla Legal):

- Identificación copropiedad (NIT conjunto / datos registrales).
- Administradora saliente y entrante (NIT, razón social).
- Fecha de corte propuesta y alcance (datos operativos + cartera).
- Autorización a GestiaPH para ejecutar cambio de `management_company_id` y reasignar usuarios corporativos según listas aprobadas.

Sin tripartito firmado: estado máximo `tripartite_pending` — **prohibido** cutover.

## Checklist migración de datos

| # | Ítem | Owner |
| --- | --- | --- |
| 1 | Export completo saliente (unidades, coeficientes, copropietarios, residentes) | Saliente + CCS |
| 2 | PQRS abiertos y historial | Saliente |
| 3 | Reservas futuras zonas comunes | Saliente |
| 4 | Visitantes / listas portería vigentes | Saliente |
| 5 | Mapping validado entrante (sin pérdida de `coproperty_id`) | CTO |
| 6 | Import en staging + prueba RLS entrante/saliente | CTO |
| 7 | Comunicación copropietarios (plantilla es-CO) | CCS |

## Corte fiscal y cartera

Coordinación **CFO** (cliente + GestiaPH según contrato):

- **Fecha de corte:** saldos de cuota de administración y conceptos acordados; no iniciar corte sin acta o documento equivalente.
- **Paz y salvo:** histórico permanece en la copropiedad; obligaciones posteriores al corte son responsabilidad de la entrante.
- **Facturación electrónica / Siigo:** fuera del núcleo M31 v1; registrar dependencia y fecha objetivo en expediente.

## Wompi — titular y cutover

Referencia cruzada: checklist onboarding Wompi por copropiedad (programa integraciones).

| Escenario | Titular Wompi |
| --- | --- |
| Copropiedad bajo administradora (L1) | Según contrato: cuenta administradora o cuenta conjunto |
| P-AUTO | Representante legal del conjunto |
| M31 | **Nuevo** titular definido en tripartito; KYC completado **antes** del corte |

Pasos CS:

1. Alta / verificación titular en Wompi (entrante o conjunto).
2. Webhook y llaves en entorno de la **misma** `coproperty_id` (no recrear tenant).
3. Prueba de pago sandbox + un pago real mínimo post-corte.
4. Desactivar webhook titular saliente tras ventana acordada.

## Gate G-MIGRATION-ADMIN

Checklist de go (**todos** Sí):

- [ ] Tripartito archivado
- [ ] Acta corte fiscal / saldos (CFO)
- [ ] Import staging OK + evidencia RLS (CTO)
- [ ] Wompi titular activo o plan de pagos manuales documentado (CCS)
- [ ] Runbook rollback probado (CTO)
- [ ] Comunicación programada T-24h (CCS)

Ejecutar cutover: transacción atómica lógica — actualizar `coproperty.management_company_id`, revocar memberships corporativos saliente, activar entrante, cerrar read-only saliente.

## Hypercare (14 días post-corte)

- Canal dedicado L2 CCS.
- Revisión diaria PQRS/portería y rechazos Wompi.
- Cierre expediente M31 → `closed` con informe de lecciones aprendidas (DPT-17).

## Fuera de alcance M31 v1

- Cambio de `coproperty_id` (fusión de conjuntos).
- Migración entre regiones / shards.
- Automatización judicial o notarial.

## Referencias

- [playbook-onboarding-cliente.md](../programa/playbook-onboarding-cliente.md)
- [debate-ccs.md](../programa/debates/debate-ccs.md)
- [mercado-inicial-colombia.md](mercado-inicial-colombia.md)