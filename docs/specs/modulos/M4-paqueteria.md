---
modulo: M4
estado: parcial
completude: 15
dono: SD
prioridade: P1
---

# M4 Paquetería: especificación técnica

> **Estado auditado (2026-12-12):** `parcial` · 15% · P1 · dono SD — [índice único de módulos](../../modulos/README.md). Só lista `parcel` pendente; sem registrar/notificar/entregar/devolver (draft #220). Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Fuente canónica de producto: [modulo-paqueteria-correspondencia.md](../../product/modulo-paqueteria-correspondencia.md) (`status: accepted`, `owner_decision: CEO 2026-12-08`). El duplicado [modulo-paqueteria.md](../../product/modulo-paqueteria.md) no se usa como fuente de estados (ver D-2).

Estado de preparação: **bloqueado** (D-1, D-2, D-3, D-8, D-9, D-13, D-14 y D-15 pendientes de CEO; D-7 pendiente de asesor).
Estado de evidencia: **parcial** (tabla `parcel` con RLS, `schema.ts:691`, migration `0013_operations_tenant_tables.sql`; sólo lectura: `GET /v1/parcels/pending` vía `listParcels`, `store.ts:374`; sin escritura, sin estados). Aislamiento de tenant cubierto por `operations/tenant-isolation.test.ts`.

## 1. Escopo

**Entra (fuente canónica):**

- Registro de ingreso: transportadora (texto libre), tracking opcional, unidad destinataria o «Sin identificar» con búsqueda, tamaño, ubicación de almacenamiento, foto opcional (bloqueada por G-DPA-BIO).
- Notificación al residente (push / in-app / email vía M6). WhatsApp solo mediante la biblioteca no oficial Baileys vía M74 (D6, Julio 2026-12-12; número de la administradora, opt-in, ritmo conservador y fallback push/in-app/email) — nunca la API oficial de WhatsApp (D-9).
- Retiro: OTP o firma configurable (D-6), `delivered_to_person` obligatorio, timestamp y `received_by_staff_id`.
- Devolución por vencimiento o rechazo; alerta a administrador; reporte > 72 h (G-OPS-04).
- Cola de paquetes pendientes para portería y consulta de estado para el residente de su unidad.
- Bitácora de quién recibió y entregó.
- Operación offline en App/PWA de campo (requisito de aceptación E1, ver RN-10).

**No entra (módulo dono):** cobro contra entrega (cartera, M8); sensor de casillero (M12; solo el duplicado lo menciona, D-2). Itens fora do sistema: ver seção 14.

**Público:** P-ADM, P-COP, P-AUTO, P-CAM, P-OTR (según frontmatter canónico). **Épica:** E1 (extensión), prioridad P1 según [catalogo-modulos.md:30](../../archive/2026-12/programa/catalogo-modulos.md).

**Jurisdicción:** `CO` (implementación actual). Expansión prevista: América Latina sin Brasil, fuera del sistema (D-O1); cada país requiere ADR propia y revisión de gates legales (ver README, sección «Jurisdição (multi-país)»).

## 2. Bloqueios

| Gate / ADR | Impacto en M4 | Estado | Fuente | Dueño |
| --- | --- | --- | --- | --- |
| G-TENANT | Aislamiento por `coproperty_id` antes de GA E1 | `en progreso` (tabla 2026-12-09) / `abierto` (tabla 2026-12-08); conflicto registrado | [critico-consolidado.md:21](../../archive/2026-12/programa/critico-consolidado.md), [:327](../../archive/2026-12/programa/critico-consolidado.md) | CTO |
| G-OPS | SLA de notificación y alerta de paquetes > 72 h (E1 GA) | `en progreso` / `abierto` en otra fuente; conflicto registrado | [critico-consolidado.md:33](../../archive/2026-12/programa/critico-consolidado.md), [gates/README.md:39](../../archive/2026-12/programa/gates/README.md) | COO |
| G-OPS-04 | Reporte de paquetes > 72 h en bodega (M4 reporte + M6 aviso) | ID no aparece en la tabla canónica de gates; conflicto registrado | [departamento-administrativo-operaciones.md:61](../../product/departamento-administrativo-operaciones.md), [gates/README.md:44](../../archive/2026-12/programa/gates/README.md) | COO |
| G-DPA-BIO | Foto del paquete en portería (aviso de portería aprobado) | `abierto` ([critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md)); `en progreso` en [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md), conflicto registrado | [debate-coo.md](../../archive/2026-12/programa/debates/debate-coo.md) R2 | Legal + CPO |
| G-MOBILE-STORE | Solo si se elige App Campo nativa (D-1) | `abierto` ([critico-consolidado.md:56](../../archive/2026-12/programa/critico-consolidado.md)) | [cluster-hardware-movel-integraciones.md](../../archive/2026-12/programa/gates/cluster-hardware-movel-integraciones.md) | CPO + CTO (dueño sin CPO en el cluster; conflicto) |
| G-LEGAL-MKT | Textos de notificación y copy de paquetes antes de publicar | `en progreso` ([critico-consolidado.md:27](../../archive/2026-12/programa/critico-consolidado.md)) | [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) | CMO + Legal externo |
| ADR-020 | Outbox y eventos `Parcel*` | `proposed` ([ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md), frontmatter) | ADR-020 | CTO |
| ADR-001 | RLS por tenant | `accepted`; implementación en curso ([ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md)) | ADR-001 | CTO |

## 3. Atores, permissões e matriz de partes

Matriz basada en roles existentes en `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) y en la fuente canónica. «administradora» es rol planeado de la empresa administradora (vista agregada, DB-A).

| Acción | porteria | admin_ph | residente | copropietario | administradora |
| --- | --- | --- | --- | --- | --- |
| Registrar ingreso (`POST /v1/parcels`) | ✔ | ✖ | ✖ | ✖ | ✖ |
| Notificar (`POST /v1/parcels/:id/notify`) | ✔ | ✔ | ✖ | ✖ | ✖ |
| Entregar (`PATCH /v1/parcels/:id/deliver`) | ✔ | ✖ | ✖ | ✖ | ✖ |
| Devolver (`PATCH /v1/parcels/:id/return`) | ✖ | ✔ | ✖ | ✖ | ✖ |
| Ver cola pendiente (`GET /v1/parcels/pending`) | ✔ | ✔ | ✖ | ✖ | ✖ |
| Ver estado de su paquete (`GET /v1/parcels/mine`) | ✖ | ✖ | ✔ própria unidad | ✔ própria unidad | ✖ |
| Ver cola agregada por sede | ✖ | ✖ | ✖ | ✖ | ✔ (solo lectura, DB-A) |
| Ver KPIs y reporte > 72 h | ✖ | ✔ | ✖ | ✖ | ✔ |

Nota: hoy `handleListParcels` acepta `PORTERIA` y `ADMIN_PH` (`apps/api/src/modules/operations/handlers.ts:382-390`); el resto es planeado.

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | receber o pacote | ver estado do próprio pacote, ser notificado | retirar em prazo, identificar-se | pacotes da própria unidade | — | — (compra é fora do app, D20) | PQRS/SAC por extravio/atraso |
| Portería | registrar e entregar sem fila | registrar ingresso, notificar, entregar | bitácora de estado, foto só sem G-DPA-BIO aberto | cola pendente | entrega registrada | — | via admin_ph |
| Admin_ph | bodega sem acúmulo | devolver, ver KPI >72h (RN-7) | alerta e reporte de atraso | cola e KPIs | devolução | — | — |
| Administradora | visão agregada por sede | leitura agregada e KPIs (DB-A) | não ver dado pessoal em evento (RN-9) | agregado | política de bodega | assinatura (M60) | via SAC/contrato |
| Transportadora/entregador | entregar na portería | registro com tracking opcional | identificar-se, não acessar unidades | confirmação de recebimento | — | — | via residente |
| Plataforma (GestiaPH) | notificação rastreada (M6/M74) | — | sem PII em eventos, offline com outbox (RN-10) | métricas de cola | — | custo da operação | — |

## 4. Histórias e regras de negócio

**Histórias**

- US-1: Como portero, quiero registrar un paquete con unidad destinataria, para que el residente sea notificado.
- US-2: Como residente, quiero ver el estado de mi paquete, para saber si debo retirarlo.
- US-3: Como portero, quiero entregar el paquete con OTP o firma, para dejar trazabilidad de quién lo retiró.
- US-4: Como administrador, quiero ver paquetes vencidos o > 72 h, para escalar y devolverlos.
- US-5: Como portero sin conexión, quiero registrar y entregar paquetes, para no detener la portería.

**Reglas de negocio**

- RN-1: Notificación ≤ 15 min desde `Recibido` (fuente: [modulo-paqueteria-correspondencia.md:43](../../product/modulo-paqueteria-correspondencia.md); COO en [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md)). Aceptada.
- RN-2: Transiciones: `Recibido → Notificado`; `Notificado → Entregado`; `Notificado → Devuelto`. Cualquier otra transición responde 409 (`invalid_transition`). Fuente: diagrama [modulo-paqueteria-correspondencia.md:25-33](../../product/modulo-paqueteria-correspondencia.md). Aceptada. (`Recibido → Devuelto` directo no está permitido en la fuente canónica.)
- RN-3: `Entregado` exige `delivered_to_person` y prueba de entrega (OTP o firma). Sin ellos responde 400. Fuente: campos de [modulo-paqueteria-correspondencia.md:35-41](../../product/modulo-paqueteria-correspondencia.md) y D-6.
- RN-4: Notificación única por `parcel_id`: repetir `notify` sobre un paquete ya `Notificado` responde 200 sin nuevo envío. Fuente: idempotencia de notificaciones en [modulo-paqueteria-correspondencia.md:52-55](../../product/modulo-paqueteria-correspondencia.md).
- RN-5: Plazo de devolución: `[PENDENTE-ASESOR]`. La fuente no fija días. Se parametriza por copropiedad (`return_after_days`, nullable hasta decisión). Ver D-3 y Q-1.
- RN-6: Destinatario desconocido: `unit_id` nulo y `recipient_free_text` obligatorio con etiqueta «Sin identificar» y búsqueda posterior. Fuente: [modulo-paqueteria-correspondencia.md:35-41](../../product/modulo-paqueteria-correspondencia.md).
- RN-7: Paquete > 72 h en bodega genera alerta y reporte a administrador (G-OPS-04). Fuente: [departamento-administrativo-operaciones.md:61](../../product/departamento-administrativo-operaciones.md). Aceptada como umbral operativo; el ID G-OPS-04 queda en conflicto (D-5).
- RN-8: Foto del paquete: no se persiste imagen mientras G-DPA-BIO esté abierto. Campo `photo_ref` nulo por defecto. Ver D-8.
- RN-9: Ningún dato personal del destinatario (`delivered_to_person`, `recipient_free_text`) viaja en eventos. Solo IDs y estado. Propuesta de engenharia, aceptada (D-11).
- RN-10: Registro y entrega funcionan sin conexión en App/PWA de campo y se sincronizan con outbox; sin cola offline no se promete GA de portería. Fuente: [debate-critic.md:180](../../archive/2026-12/programa/debates/debate-critic.md).
- RN-11: Notificación por WhatsApp solo sale por la biblioteca no oficial Baileys vía M74 (D6: nunca API oficial), con opt-in, número de la administradora, ritmo conservador y fallback; sin opt-in no sale (D-9). Fuente: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md) R2.
- RN-12: Todo cambio de estado registra actor (`received_by_staff_id` o usuario), instante (`America/Bogota`) y estado previo. Fuente: [modulo-paqueteria.md](../../product/modulo-paqueteria.md) (criterio de bitácora, duplicado; aceptado por consistencia con el canónico).

## 5. Modelo de dados

Existe una sola tabla, mínima: `parcel` (`id`, `coproperty_id`, `recipient_unit`, `received_at`; `apps/api/src/db/schema.ts:691`, migration `0013_operations_tenant_tables.sql`) con RLS por `coproperty_id` (ADR-001). Las demás tablas de esta sección son **planeadas** y no existen. Entidades con regla o valor de jurisdicción llevan `country_code` (ISO 3166-1 alpha-2; `CO` hoy).

**`parcels`** (planeada)

| Columna | Tipo | Nulo | PII | Nota |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| country_code | char(2) | não | não | ISO 3166-1; `CO` hoy |
| unit_id | uuid | sim | não | nulo = «Sin identificar» (RN-6) |
| recipient_free_text | text | sim | sim | búsqueda manual |
| carrier_label | text | sim | não | texto libre |
| storage_location | text | sim | não | ubicación en portería |
| status | text (enum) | não | não | `received`, `notified`, `delivered`, `returned` |
| received_by_staff_id | uuid | não | não | staff de turno |
| received_at | timestamptz | não | não | |
| notified_at | timestamptz | sim | não | |
| delivered_at | timestamptz | sim | não | |
| delivered_to_person | text | sim | sim | obligatorio si `delivered` (RN-3) |
| delivery_proof_method | text (enum) | sim | não | `signature` / `otp` |
| otp_hash | text | sim | sim | nunca en claro |
| photo_ref | text | sim | sim | nulo hasta G-DPA-BIO (RN-8) |
| version | int | não | não | control optimista |
| created_at / updated_at | timestamptz | não | não | |

Índices: `(coproperty_id, status, received_at)`; `(coproperty_id, unit_id, status)`.
Unicidad: `(parcel_id, kind)` en `parcel_notifications` para idempotencia (RN-4).

**`parcel_transitions`** (planeada, bitácora): `id`, `coproperty_id`, `parcel_id`, `from_status`, `to_status`, `actor_id`, `occurred_at`, `reason` (nullable). Sin PII.

**`parcel_notifications`** (planeada): `id`, `coproperty_id`, `parcel_id`, `kind`, `channel`, `created_at`. Unicidad `(parcel_id, kind)`.

**`coproperty_parcel_settings`** (planeada): `coproperty_id` PK, `country_code` (char(2), obligatorio), `timezone` (IANA; dato por copropiedad, `America/Bogota` para CO), `return_after_days` (nulo hasta Q-1), `notify_sla_minutes` (default 15, RN-1), `overdue_alert_hours` (default 72, RN-7). Reglas de plazo, retención y consentimiento se cargan como dato por `country_code`, no como constante en código.

Transición con compare-and-set: `UPDATE parcels SET status = $to ... WHERE id = $id AND status = $from`; 0 filas = 409. Propuesta de engenharia.

## 6. API e contratos

Ningún endpoint de escritura existe hoy. Solo `GET /v1/parcels/pending` (`apps/api/src/app.ts:150-151`).

Formato de error: el repo usa `{ "error": "<code>", "message": "<es-CO>" }` vía `errorResponse` (`apps/api/src/tenant/errors.ts:32-40`); códigos existentes `forbidden_role` (403), `forbidden_coproperty` (403), `unauthenticated` (401), `missing_coproperty_id` (400). Los códigos nuevos son planeados: `validation_error` (400), `delivery_proof_required` (400), `parcel_not_found` (404), `invalid_transition` (409), `idempotency_key_conflict` (409). Ver D-12.

| Método | Ruta | Papel | Entrada | Respuesta | Errores | Idempotency-Key |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/v1/parcels/pending` | porteria, admin_ph | query `status`, paginación | 200 `{ items }` (existe, fixture) | 401, 403 `forbidden_role` | no |
| GET | `/v1/parcels/mine` | residente, copropietario | — | 200 (solo su unidad) | 401, 403 | no |
| POST | `/v1/parcels` | porteria | `unit_id?`, `recipient_free_text?`, `carrier_label?`, `storage_location?` | 201 `{ id, status: "received" }` | 400, 403 | sí |
| POST | `/v1/parcels/:id/notify` | porteria, admin_ph | — | 200 (idempotente, RN-4) | 404, 409 | no |
| PATCH | `/v1/parcels/:id/deliver` | porteria | `delivered_to_person`, `proof { method, otp_code?, signature_ref? }` | 200 | 400 `delivery_proof_required`, 404, 409 | sí |
| PATCH | `/v1/parcels/:id/return` | admin_ph | `reason` (`plazo_vencido` / `rechazo` / `otro`) | 200 | 400, 404, 409 | sí |

Notas: `Idempotency-Key` es obligatoria en escrituras de custodia (entrega y devolución); la fuente no la exige por ser financiera, se aplica por engenharia (D-11). `received_by_staff_id` se deriva de la sesión, nunca del cuerpo. Un paquete de otra copropiedad responde 404, no 403, para no revelar existencia.

## 7. Integrações e eventos

Entrega por outbox transaccional según ADR-020 (`domain_event`, relay con `FOR UPDATE SKIP LOCKED`, JetStream con `Nats-Msg-Id = event_id`). Pendiente de aceptación de ADR-020 (`proposed`).

| Evento | Productor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `ParcelReceived` | M4 `parcels` | M6 (aviso), KPI | `event_id`, `parcel_id`, `coproperty_id`, `unit_id`, `occurred_at` | outbox |
| `ParcelNotified` | M4 `parcel_notifications` | auditoría, KPI | `event_id`, `parcel_id`, `coproperty_id`, `occurred_at` | outbox |
| `ParcelDelivered` | M4 | auditoría, KPI | `event_id`, `parcel_id`, `coproperty_id`, `occurred_at` | outbox |
| `ParcelReturned` | M4 | M6 (alerta a administrador), reporte G-OPS-04 | `event_id`, `parcel_id`, `coproperty_id`, `reason`, `occurred_at` | outbox |

Sin datos personales en payload (RN-9). Consumidores idempotentes por `event_id`.

Integración con M3: un visitante puede retirar paquete si tiene visita activa y autorización; timeline compartida M3+M4 ([debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md) R2). Integración con M1: unidad y residentes ([modulo-paqueteria-correspondencia.md:57-64](../../product/modulo-paqueteria-correspondencia.md)).

## 8. Requisitos não funcionais

- **Retención:** `[PENDENTE-ASESOR]` (Q-2). Debate legal: configurable, con borrado programado y logs de acceso ([debate-legal.md:63-86](../../archive/2026-12/programa/debates/debate-legal.md)). Fotos sin retención indefinida (RN-8).
- **Auditoría:** `parcel_transitions` y accesos a `delivered_to_person` / `photo_ref` registrados.
- **Fuso:** por copropiedad vía `coproperty_parcel_settings.timezone`; en CO `America/Bogota`. Los KPIs «hoy» usan el día de ese fuso.
- **Locale:** `es-CO` para textos al usuario.
- **Jurisdicción — específico de Colombia:** Ley 1581 (datos personales; [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md), [debate-critic.md:139](../../archive/2026-12/programa/debates/debate-critic.md)), Ley 675 (propiedad horizontal), `America/Bogota`, `es-CO`, COP. Ninguna de estas referencias aparece como constante en el código propuesto.
- **Jurisdicción — reaprovechable en otro país:** máquina de estados, outbox, RLS por `coproperty_id`, idempotencia, formato de error y esquema con `country_code`. Plazo de devolución, retención, textos de consentimiento y zona horaria cambian por país como dato; requieren asesor local (`[PENDENTE-ASESOR]`).
- **Código:** ninguna constante de país en el código propuesto; la variación vive en `coproperty_parcel_settings` o en tabla de reglas por `country_code`.
- **Latencia:** evento de portería → UI < 3 s p95 (NFR-LAT-PORT, [mapa-contextos-nfr.md:48](../../architecture/mapa-contextos-nfr.md)); depende de lab H1 / edge.
- **Disponibilidad y offline:** operación offline en campo (RN-10); sincronización sin pérdida de escrituras.
- **Límites de tasa:** no aplica (sin API pública).
- **SLA operativo:** notificación ≤ 15 min (RN-1); meta de entrega 48 h ([debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md)); alerta > 72 h (RN-7). Los números son de COO sin datos de campo en Colombia (riesgo R-2).

## 9. Estado real no repo (evidência)

- `apps/api/src/modules/operations/handlers.ts:382-390`: `handleListParcels`, exige `PORTERIA` o `ADMIN_PH`, responde `{ items: listParcels(copropertyId) }`. **fixture**.
- `apps/api/src/app.ts:88` (índice) y `:150-151` (`GET /v1/parcels/pending`).
- `apps/api/src/modules/operations/store.ts:92` (tipo `ParcelPending`: `id`, `copropertyId`, `recipient_unit`, `received_at`; sin estado). `listParcels` `:374` lee `parcel` bajo RLS; semilla de desarrollo `pkg-001` en `seedOperationsFixtures` (`:381`). **parcial** (persistido, sólo lectura).
- `apps/web/src/api/operations.ts:65-66`: `fetchParcels` → `/v1/parcels/pending`.
- `apps/web/src/features/porteria/pages/PorteriaPage.tsx:20-22` (query `["parcels"]`) y `:85-95` (lista con `recipient_unit`).
- `apps/web/src/locales/es-CO.ts:96`: `parcels: "Paquetes pendientes (M4)"`. Expone ID de módulo al usuario; a corregir.
- Ausente: tablas `parcels` en `apps/api/db/migrations/`, `apps/api/src/db/schema.ts`, `packages/contracts/src/`; `Idempotency-Key` en `apps/api/src`; OTP; tests de paquetes (`apps/api/src/modules/*.test.ts`; solo visitantes en `p0-p1-routes.test.ts:58-68`).

## 10. Testes

- T-1 (US-1, RN-6): registrar paquete sin `unit_id` crea registro con `recipient_free_text` y aparece en búsqueda «Sin identificar». Falla si el paquete se pierde del listado.
- T-2 (RN-2): transición `Recibido → Devuelto` directa responde 409 y no cambia `status`.
- T-3 (RN-2): `Entregado → Notificado` responde 409 y no escribe en `parcel_transitions`.
- T-4 (RN-3): `deliver` sin `delivered_to_person` o sin prueba responde 400 `delivery_proof_required`.
- T-5 (RN-4): dos `notify` concurrentes crean una sola fila en `parcel_notifications` y un solo `ParcelNotified`.
- T-6 (ADR-001): residente de copropiedad A no ve paquete de copropiedad B; responde 404.
- T-7 (RN-9): payload de `ParcelDelivered` no contiene `delivered_to_person` ni `recipient_free_text`.
- T-8 (ADR-020): cambio de estado y fila en `domain_event` se escriben en la misma transacción; fallo intermedio no deja evento huérfano.
- T-9 (RN-7): paquete `Notificado` con 73 h responde en alerta; con 71 h no. Usa `America/Bogota` para el corte diario de KPI.
- T-10 (RN-8): `photo_ref` no se persiste mientras la bandera G-DPA-BIO esté cerrada.
- T-11 (fixture): `GET /v1/parcels/pending` con datos de fixture no se usa en producción (flag de entorno). Falla si el fixture filtra datos reales.
- T-12 (RN-10): registro offline sincronizado dos veces no duplica paquete (`Idempotency-Key`).

## 11. Debate e decisões

Debate simulado con la equipe completa. No es decisión del CEO (ver [debate-cto.md](../../archive/2026-12/programa/debates/debate-cto.md) y demás). Un papel sin impacto registra motivo.

| Papel | Posición / objeción / condición | Fuente |
| --- | --- | --- |
| CEO | Autoridad de canon; no decide solo. Conflictos de fuente van a `pendente CEO`. | [modulo-paqueteria-correspondencia.md:8](../../product/modulo-paqueteria-correspondencia.md) |
| CTO | Bounded context `porteria`; RLS con `SET LOCAL` (riesgo); outbox; G-TENANT antes de GA. | [debate-cto.md](../../archive/2026-12/programa/debates/debate-cto.md) |
| SD | Contexto `porteria` con dueño de esquema lógico; NFR portería evento→UI < 3 s p95; piloto calibra NFR. | [debate-sd.md](../../archive/2026-12/programa/debates/debate-sd.md) |
| SA | Núcleo CO (portería, PQRS, cartera básica, comunicaciones); outbox y webhooks. | [debate-sa.md](../../archive/2026-12/programa/debates/debate-sa.md) |
| DP | Sin posición registrada para paquetes en [debate-dp.md](../../archive/2026-12/programa/debates/debate-dp.md). Propuesta de esta spec: máquina de estados en un solo módulo (no aceptada). | [debate-dp.md](../../archive/2026-12/programa/debates/debate-dp.md) |
| CPO | M4 en el mapa; portería exige capacitación; 6 apps nativas vs PWA (conflicto D-1); demo P1 M4. | [debate-cpo.md:49,79,89](../../archive/2026-12/programa/debates/debate-cpo.md) |
| CFO | Sin impacto directo: M4 no emite factura ni cobra (cobro contra entrega fuera de escopo; M8). | [modulo-paqueteria.md](../../product/modulo-paqueteria.md) (fuera de escopo) |
| COO | SLA 15 min / 48 h; OTP o firma; WhatsApp tras G-OPS; foto tras G-DPA-BIO; prioridad E1 ext. M4 antes de M7. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md), [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) |
| CMO | Pilar «operación con evidencia (visitas, paquetes)»; copy de paquete aprobado (G-LEGAL-MKT); sin promesa de tracking externo. | [debate-cmo.md:57,235-240](../../archive/2026-12/programa/debates/debate-cmo.md) |
| CHRO | Provisionamiento de rol `porteria`; `received_by_staff_id` ligado a turno; shell portería sin re-auth PIN expone a staff. Sin impacto en RH del M4 directo. | [debate-chro.md:19,144,171](../../archive/2026-12/programa/debates/debate-chro.md) |
| CCO | Sin impacto: el debate no cita paquetes. | [debate-cco.md](../../archive/2026-12/programa/debates/debate-cco.md) |
| CCS | Primer valor = portería o PQRS live en ≤ 30 días; SLA medido por uso real. | [debate-ccs.md:92,111,124](../../archive/2026-12/programa/debates/debate-ccs.md) |
| CSO | No mezclar paquetes y pánico en la misma lista (pin visual); KPI «paquetes pendientes» separado. | [debate-cso.md:74,144-148](../../archive/2026-12/programa/debates/debate-cso.md) |
| Legal | Foto/documento y firma: `[PENDENTE-ASESOR]`; retención configurable con borrado programado; texto de autorización en portería; rol portería con mínimo privilegio. Sin parecer jurídico. | [debate-legal.md:63-86](../../archive/2026-12/programa/debates/debate-legal.md) |
| Crítico | C-1: foto sin G-DPA-BIO. C-2: WhatsApp sin opt-in. C-3: cola offline portería como criterio de aceptación E1. C-4: sin datos de SLA 48 h en CO. C-5: conflictos de estado de gates y de duplicados. | [debate-critic.md:180](../../archive/2026-12/programa/debates/debate-critic.md), [debate-coo.md:219](../../archive/2026-12/programa/debates/debate-coo.md) |

**Decisiones**

| ID | Decisión | Fuente | Estado | Dueño |
| --- | --- | --- | --- | --- |
| D-1 | Superficie: App Campo nativa (`catalogo-modulos.md:30`) vs PWA Campo (`:35-36`, duplicado). | [catalogo-modulos.md:30,35,36](../../archive/2026-12/programa/catalogo-modulos.md) | `pendente CEO` | CEO + CPO |
| D-2 | Fuente canónica: `modulo-paqueteria-correspondencia.md` vs duplicado `modulo-paqueteria.md`; retirar el duplicado. | product/ (ambos `accepted`) | `pendente CEO` | CEO + CTO |
| D-3 | Plazo de devolución: sin valor en fuente. | canónico (sin número) | `pendente CEO` (+ asesor) | CEO + asesor |
| D-4 | SLA notificación ≤ 15 min; meta entrega 48 h. | [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) | `aceita` | COO |
| D-5 | Alerta > 72 h (G-OPS-04). ID fuera de la tabla canónica. | [departamento-administrativo-operaciones.md:61](../../product/departamento-administrativo-operaciones.md) | `aceita` (umbral); ID en conflicto | COO |
| D-6 | Entrega con OTP o firma configurable; `delivered_to_person` obligatorio. | [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) | `aceita` | COO |
| D-7 | Retención de registros y fotos de paquetes. | [debate-legal.md:63-86](../../archive/2026-12/programa/debates/debate-legal.md) | `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`: sem prazo legal; parâmetro por copropiedad, padrão 90 dias ([resolução](../../archive/2026-12/programa/resolucoes-juridicas-retencao-2026-12-10.md#m3-d-7-e-m4-d-7-retenção-de-visitante-e-de-paquetes)) | asesor |
| D-8 | Foto del paquete: no persistir hasta G-DPA-BIO. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md) | `pendente CEO` (+ G-DPA-BIO) | CEO + Legal |
| D-9 | WhatsApp: decidido D6 (Julio, 2026-12-12) — solo biblioteca no oficial Baileys vía M74, nunca API oficial; opt-in, número de la administradora, ritmo conservador y fallback. Numeración INT-WhatsApp/M24 en conflicto (catálogo M24 = Proveedores) sigue como registro. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md); [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md) | `decidida D6` | COO (implementación M74) |
| D-10 | App Campo nativa depende de G-MOBILE-STORE; owner conflicto CPO + CTO. | [cluster-hardware-movel-integraciones.md](../../archive/2026-12/programa/gates/cluster-hardware-movel-integraciones.md) | `pendente CEO` | CEO |
| D-11 | Tablas planeadas con RLS por `coproperty_id`; `Idempotency-Key` en escrituras de custodia; eventos sin PII. | ADR-001, ADR-020 | `aceita` (engenharia) | CTO |
| D-12 | Formato de error: repo usa `{ error, message }` (`tenant/errors.ts:32-40`); M8 usa otro formato. Adoptar el del repo. | `apps/api/src/tenant/errors.ts:32-40` | `aceita` (engenharia) | CTO |
| D-13 | OCR de guías con confirmação humana: "fase 2" en el texto de escopo de esta spec; sin fuente de producto localizada [INFERÊNCIA]. Fuera del escopo hasta decisión. | Spec M4 (sin fuente localizada) [INFERÊNCIA] | `pendente CEO` | CEO + CPO |
| D-14 | Integración con API de transportadoras, tracking externo y gestión de courier externo: sin promesa de tracking externo. | [debate-cmo.md:57,235-240](../../archive/2026-12/programa/debates/debate-cmo.md) | `pendente CEO` | CEO + CMO |
| D-15 | Facturación logística y retención legal aduanera: fuera de escopo en la fuente; sin módulo dueño localizado [INFERÊNCIA]. | [modulo-paqueteria.md](../../product/modulo-paqueteria.md) (fuera de escopo, CFO) | `pendente CEO` | CEO + CFO |
| D-16 | Brasil (`BR`) fuera del sistema (D-O1); ningún acceso, ruta o campo brasileño. | `docs/specs/modulos/README.md`, sección Jurisdição | `aceita` (dueño CEO; decisión del dueño D-O1 en `docs/programa/decisoes-do-dono-2026-12-09.md`) | CEO |

**Objeções do Crítico:** C-1 a C-5 arriba, sin resolver. Ver riesgos.

## 12. Perguntas abertas

| ID | Pregunta | Dueño | Plazo |
| --- | --- | --- | --- |
| Q-1 | ¿Cuántos días tras «Notificado» se permite retirar antes de devolución? (D-3, RN-5) | CEO + asesor | pendiente |
| Q-2 | ¿Cuál es el plazo de retención de registros de paquete y fotos, y qué borrado programado aplica? (D-7) | asesor | pendiente |
| Q-3 | ¿Qué texto de autorización se muestra en portería al registrar foto? (G-DPA-BIO) | Legal + CPO | pendiente |
| Q-4 | ¿Qué superficie se elige: App Campo nativa o PWA Campo? (D-1) | CEO + CPO | pendiente |
| Q-5 | ¿Se retira el duplicado `modulo-paqueteria.md` y cuál es el criterio? (D-2) | CEO | pendiente |
| Q-6 | ¿Cómo se resuelven los estados conflictivos de G-TENANT, G-OPS y G-DPA-BIO entre tablas de `critico-consolidado.md`? | CTO + COO | pendiente |
| Q-7 | ¿Qué ID corresponde a G-OPS-02 y G-OPS-04 en la tabla canónica de gates? (D-5) | COO | pendiente |

## 13. Riscos e dependências (máx 5)

1. **R-1 — Foto y retención sin fuente (G-DPA-BIO, retención):** persistir imagen antes de aviso aprobado expone datos de visitantes y destinatarios. Mitigación: `photo_ref` nulo (RN-8).
2. **R-2 — SLA 48 h sin datos de campo en Colombia:** la meta se publica sin medición. Mitigación: medir piloto antes de prometer al residente.
3. **R-3 — Offline y iOS:** portería sin cola offline no cumple E1 ([debate-critic.md:180](../../archive/2026-12/programa/debates/debate-critic.md), [:174](../../archive/2026-12/programa/debates/debate-critic.md)). Mitigación: outbox + prueba T-12.
4. **R-4 — Estados de gates y ADR inconsistentes:** G-TENANT, G-OPS, G-DPA-BIO aparecen con dos estados en `critico-consolidado.md`. Mitigación: Q-6.
5. **R-5 — Canal WhatsApp sin opt-in:** notificación por canal no habilitado. Mitigación: RN-11 y D-9.

## 14. Fora de escopo

- Integração com API de transportadoras, tracking externo e gestão de courier externo. Dono: CEO + CMO. Estado: `pendente CEO` (D-14).
- Facturación logística e retención legal aduanera. Dono: CEO + CFO. Estado: `pendente CEO` (D-15).
- OCR de guías com confirmação humana. Dono: CEO + CPO. Estado: `pendente CEO` (D-13).
- Biometria em portería, fora de G-DPA-BIO (foto segue D-8). Dono: CEO + Legal. Estado: `pendente CEO` (D-8).
- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-16).

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-6): residente/porteria da copropiedad A não vê pacote de B (404, sem vazar existência); regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em `parcel` e transições.
- [ ] Cross-role 403: residente não registra/entrega/devolve pacote (só vê o da própria unidad, US-2); `accountant`/consejo sem escrita de custódia recebem 403 `forbidden_role`.
- [ ] US-1/RN-6/T-1: pacote sem `unit_id` exige `recipient_free_text`, entra como «Sin identificar» e é encontrável na busca posterior.
- [ ] RN-2/T-2,T-3: transições fora de `Recibido → Notificado → Entregado|Devuelto` retornam 409 `invalid_transition` sem mudar status nem gravar transição.
- [ ] US-3/RN-3/T-4: `Entregado` exige `delivered_to_person` + OTP ou firma; sem prova → 400 `delivery_proof_required`; RN-12 grava ator, instante `America/Bogota` e estado anterior.
- [ ] RN-1/RN-4/T-5: notificação ≤15 min de `Recibido`, única por `parcel_id` — `notify` repetido/concorrente gera um só envio e um só evento.
- [ ] D6: aviso por WhatsApp, se habilitado, sai só pela biblioteca não oficial Baileys via M74 (número da administradora, opt-in, ritmo conservador, fallback push/in-app/email) — nunca pela API oficial do WhatsApp; sem opt-in, nenhum WhatsApp sai (RN-11/D-9).
- [ ] US-4/RN-7/T-9 + RN-8/T-10 + RN-9/T-7: pacote >72h em bodega alerta o administrador (71h não); `photo_ref` não persiste com G-DPA-BIO fechado; eventos sem PII do destinatário.
- [ ] US-5/RN-10/T-12: registro/entrega offline na portería sincroniza por outbox sem duplicar (`Idempotency-Key`); D20: nenhuma cobrança/contra-entrega é paga no app — extravio/atraso contesta-se via SAC (D21).
- [ ] Seed demo es-CO: portería do «Conjunto Residencial Los Arrayanes» com pacote `Recibido`, um `Notificado` há 73h, um «Sin identificar» e um `Entregado` com OTP, transportadoras colombianas fictícias e unidades `A-101`/`B-203`; docs atualizados no mesmo PR (esta spec, contratos/API e runbook afetados), sem divergência spec×código.

## 15. Backlog (IDs `<ID>-<n>`)

| ID | Historia / tarea | Épica | Dependencia de gate |
| --- | --- | --- | --- |
| M4-1 | Tablas `parcels`, `parcel_transitions`, `parcel_notifications`, `coproperty_parcel_settings` con RLS | E1 | G-TENANT |
| M4-2 | Endpoints de escritura (`POST`, `notify`, `deliver`, `return`) con 409 y `Idempotency-Key` | E1 | G-TENANT, ADR-020 |
| M4-3 | Outbox y eventos `Parcel*` sin PII | E1 | ADR-020 |
| M4-4 | Notificación por M6 y canal WhatsApp condicionado | E1 | G-OPS, D-9 |
| M4-5 | Alerta > 72 h y reporte G-OPS-04 | E1 | G-OPS, D-5 |
| M4-6 | App/PWA de campo con cola offline (superficie según D-1) | E1 | G-MOBILE-STORE (solo si App nativa), D-1 |
