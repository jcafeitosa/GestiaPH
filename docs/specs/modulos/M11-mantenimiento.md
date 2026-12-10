# M11 Mantenimiento (tablero de tareas y órdenes de trabajo): spec técnica

Status: `parcial` (evidência: tabela `work_task` com RLS na migration `0013_operations_tenant_tables.sql`, acesso por `operations/store.ts`, isolamento em `operations/tenant-isolation.test.ts`; sem MQTT, preventivos nem OT completas) · Preparação: `bloqueado` (G-TENANT para E5; G-OPS e G-HW-OEM para MQTT/GA; dono: CEO para D-1 a D-12; asesor legal para Q-1 a Q-3 e D-13) · Jurisdição: CO · Épica: E5 · Catálogo: [catalogo-modulos.md](../../programa/catalogo-modulos.md) (fila `M11`, App Campo / PWA Campo, UX-D6)

Convenção: "fixture" = rota e persistência existem só em memória (`apps/api/src/modules/domain/dev-fixtures.ts`); a listagem e a mudança de status de tarefas já persistem em Postgres (ver Status). Tabelas, rotas `POST`, eventos e regras marcadas como **planejado** não existem no código. Valores sem fonte citada aparecem como `[PENDENTE-ASESOR]` ou D-n/Q-n.

---

## 1. Escopo

**Entra (existe em fixture):**
- Listar tareas de mantenimiento del conjunto (`GET /v1/workforce/tasks`).
- Actualizar estado de una tarea (`PATCH /v1/workforce/tasks/:id`).
- Roteamiento de PQRS de mantenimiento a M11 (`routed_to = "M11"`), sin crear tarea (ver D-3).

**Entra (planejado, depende de D-1 y D-2):**
- Órdenes de trabajo (OT) con `asset_id` nullable, proveedor y contrato opcionales.
- Historial de actividad (`task_activity`) de cada cambio de estado.
- Tarea generada desde PQRS de manutenimiento (`source_type = pqrs`).

**No entra:** MQTT/hardware de portería y cerraduras (M12, G-HW-OEM); App Campo nativa (ver [modulo-apps-moviles-nativas.md](../../product/modulo-apps-moviles-nativas.md)); costo, compras y facturas (M24/M16); patrimonio (M15 o M23, ver D-4); cita de calendario preventivo (M7 bloqueo por OT, ver [submodulo-enrutamiento-novedades-m5-m21-m11.md](../../product/submodulo-enrutamiento-novedades-m5-m21-m11.md)).

Fuente de alcance: [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md) (WorkTask, TaskActivity, prioridades P1–P2 como citação de fonte) y [submodulo-enrutamiento-novedades-m5-m21-m11.md](../../product/submodulo-enrutamiento-novedades-m5-m21-m11.md) (origen PQRS → M11; kanban).

---

## 2. Bloqueos

| ID | Bloqueo | Efecto en M11 | Fuente | Estado |
|----|---------|---------------|--------|--------|
| G-TENANT | RLS real por `coproperty_id` aún no verificado en tablas de dominio | Bloquea GA de E5 (staff y mantenimiento) | [critico-consolidado.md](../../programa/critico-consolidado.md) (`:25`, `:153`); [debate-critic.md](../../programa/debates/debate-critic.md) (`:329`, E5 "GO condicionado G-TENANT") | en progreso |
| G-OPS | Reglas de operación (debounce MQTT, SLA de emergencia) | Bloquea rutas MQTT → OT y SLA | [critico-consolidado.md](../../programa/critico-consolidado.md) (`:33`, `:88`, `:186` R48) | en progreso |
| G-HW-OEM | Integración de hardware (eventos MQTT de sensores/equipos) | Bloquea origen `mqtt` en GA | [critico-consolidado.md](../../programa/critico-consolidado.md) (`:34`, `:89`) | abierto |
| D-1 a D-8 | Decisiones de producto y operación (sección 11) | Bloquean modelo de estados, OT y PQRS → tarea | Sección 11 | pendente CEO / asesor |

---

## 3. Atores y permisos

Matriz según código actual (`apps/api/src/modules/operations/handlers.ts:216-278`) y planeado.

| Actor (rol en `apps/api/src/auth/roles.ts:6-20`) | Listar tareas | Cambiar estado | Crear PQRS | Crear OT (planeado) | Fuente |
|---|---|---|---|---|---|
| `admin_ph` | Sí | Sí | Sí | Sí (planeado) | handlers.ts:216-278 |
| `staff` | Sí | Sí | No | Sí (planeado, D-1) | handlers.ts:216-278 |
| `porteria` | Sí (solo lectura) | No | No | No | handlers.ts:216-228 |
| `residente` / `copropietario` | No | No | Sí | No | handlers.ts:46-108 |
| `accountant`, `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`, `revisor_fiscal` | No | No | No | No | Sin acceso por omisión en handlers (no hay regla explícita; [INFERENCE]) |
| Proveedor / vendor (`employment: vendor`) | No | No | No | Planeado, D-8 | [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md) (`:47`, `:52-53`) |

RBAC por colaborador o proveedor (solo tareas asignadas): **planeado, no implementado**. Depende de G-TENANT.

---

## 4. Historias y reglas de negocio

### Historias

| ID | Historia | Fuente | Estado |
|----|----------|--------|--------|
| US-1 | Como staff, quiero ver las tareas de mi conjunto para ejecutarlas. | `apps/api/src/modules/operations/handlers.ts:216-228` | fixture |
| US-2 | Como staff o admin, quiero cambiar el estado de una tarea para reflejar el avance. | `handlers.ts:230-278` | fixture |
| US-3 | Como admin, quiero que una PQRS de mantenimiento aparezca como tarea en M11. | `routing.ts:34-39`; `submodulo-enrutamiento-novedades-m5-m21-m11.md` (`:35`) | lacuna real (sin WorkTask, ver D-3) |
| US-4 | Como admin, quiero crear una OT con activo, proveedor y contrato opcionales. | `debate-coo.md` Rodada 3 (`:91-111`) | planeado (D-1, D-2) |
| US-5 | Como admin, quiero que cada cambio de estado quede registrado con actor y fecha. | `modulo-personal-colaboradores.md` (TaskActivity, `:193`) | planeado |

### Reglas de negocio

| ID | Regla | Fuente | Estado |
|----|-------|--------|--------|
| RN-1 | `PATCH` acepta solo `todo`, `in_progress`, `in_review`, `done`, `blocked`; otro valor → 400 `invalid_status`. | `handlers.ts:251-260`; `packages/contracts/src/workforce.ts:7-13` | fixture |
| RN-2 | `PATCH` solo para `admin_ph` o `staff`. | `handlers.ts:230-278` | fixture |
| RN-3 | `GET` solo para `admin_ph`, `staff` o `porteria`. | `handlers.ts:216-228` | fixture |
| RN-4 | PQRS con asunto de mantenimiento (ascensor, filtración, fuga, agua, aire, mantenimiento, avería, eléctrico, gas, SST) → `routed_to = "M11"`. | `routing.ts:34-39`; `handlers.ts:97-99` | fixture |
| RN-5 | Listado y escritura filtrados por `coproperty_id` del contexto. | `apps/api/src/modules/domain/dev-fixtures.ts:448-463` | parcial; RLS en `work_task`, GA sigue regido por G-TENANT |
| RN-6 | Transición de estado válida (máquina de estados). | No existe en código (`dev-fixtures.ts:448-463` no valida transición) | planeado, D-1 |
| RN-7 | Debounce de eventos MQTT de 15 minutos antes de crear OT. | `debate-coo.md` Rodada 3 (`:109`) | planeado, D-7 |
| RN-8 | Asignación de emergencia en menos de 2 horas. | `debate-coo.md` Rodada 3 (`:91-111`) | proposta operacional, D-6 (no es regla legal) |
| RN-9 | Plazo legal de respuesta a PQRS: no se codifica en M11. | [matriz-pqrs-tipos-plazos.md](../../product/matriz-pqrs-tipos-plazos.md) (`:42`, `:50`, `:57`) | `[PENDENTE-ASESOR]` (Q-3) |
| RN-10 | Una PQRS genera como máximo una tarea (`source_type = pqrs`, `source_id` único). | Anti-patrón de duplicidad sin `linked_id`: [submodulo-enrutamiento-novedades-m5-m21-m11.md](../../product/submodulo-enrutamiento-novedades-m5-m21-m11.md) (`:39`) | planeado |

---

## 5. Modelo de datos

Hoy existe una tabla de tareas en Postgres: `work_task` (`apps/api/src/db/schema.ts:607`, migration `0013_operations_tenant_tables.sql`) con RLS por `coproperty_id`. No existe tabla de OT ni de actividad. Las tablas siguientes son **planeadas**, salvo `work_task` en su forma actual.

Clave de tenant: `coproperty_id uuid not null` en todas las tablas de dominio, con RLS por `current_setting('app.coproperty_id')` ([ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md)). `country_code` (ISO 3166-1 alfa-2, valor `CO`) en entidades con valor o regla de jurisdicción.

### 5.1 `work_task` (planeado; forma base en `packages/contracts/src/workforce.ts:3-18`)

| Columna | Tipo | Nulo | PII | Nota |
|---|---|---|---|---|
| id | uuid | no | No | PK |
| coproperty_id | uuid | no | No | Tenant, RLS |
| country_code | char(2) | no | No | `CO` |
| title | text | no | Posible | Puede contener datos de residente; no copiar a logs |
| status | enum | no | No | `todo`, `in_progress`, `in_review`, `done`, `blocked` (D-1) |
| priority | enum | no | No | `routine`, `high`, `emergency` |
| source_type | enum | no | No | `manual`, `pqrs`, `mqtt`, `inspection`, `preventive_plan` (+ `work_order`, D-2) |
| source_id | uuid | sí | No | Único por `(coproperty_id, source_type, source_id)` cuando no es nulo |
| assignee_staff_id | uuid | sí | Indirecto | Vincula a colaborador |
| due_at | timestamptz | sí | No | Zona `America/Bogota` en UI |
| created_at / updated_at | timestamptz | no | No | |

Índices: `(coproperty_id, status)`; `(coproperty_id, assignee_staff_id)`; unique parcial `(coproperty_id, source_type, source_id) WHERE source_id IS NOT NULL` (RN-10).

### 5.2 `work_order` (planeado, D-1 y D-2)

| Columna | Tipo | Nulo | PII | Nota |
|---|---|---|---|---|
| id | uuid | no | No | PK |
| coproperty_id | uuid | no | No | Tenant, RLS |
| country_code | char(2) | no | No | `CO` |
| task_id | uuid | sí | No | FK a `work_task` cuando la OT nace de tarea |
| asset_id | uuid | sí | No | Nullable (`debate-coo.md` Rodada 3, `:107`) |
| vendor_id | uuid | sí | Indirecto | Proveedor externo (M24 o M27, D-8) |
| contract_id | uuid | sí | No | Contrato de proveedor (M24) |
| status | enum | no | No | Estados pendientes (D-1) |
| created_at / updated_at | timestamptz | no | No | |

Índices: `(coproperty_id, status)`; `(coproperty_id, asset_id)`.

### 5.3 `task_activity` (planeado, append-only)

| Columna | Tipo | Nulo | PII | Nota |
|---|---|---|---|---|
| id | uuid | no | No | PK |
| coproperty_id | uuid | no | No | Tenant |
| task_id | uuid | no | No | FK a `work_task` |
| actor_user_id | uuid | no | Indirecto | Quién hizo el cambio |
| from_status / to_status | enum | sí / no | No | Transición |
| created_at | timestamptz | no | No | Sin UPDATE/DELETE (append-only) |

Fuente: [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md) (TaskActivity, `:193`); "saber quién hizo qué y cuándo" en [debate-chro.md](../../programa/debates/debate-chro.md) (`:106`).

---

## 6. API

Estado real: `apps/api/src/app.ts:162-167` (GET/PATCH). El resto es planeado.

| Método | Ruta | Actor | Entrada | Respuesta | Errores | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/workforce/tasks` | admin_ph, staff, porteria | Contexto de sesión (`coproperty_id`) | 200 `workTasksListSchema` (`packages/contracts/src/workforce.ts:20-22`) | 403 (rol no permitido; código exacto no verificado [INFERENCE]) | fixture |
| PATCH | `/v1/workforce/tasks/:id` | admin_ph, staff | `{ status }` | 200 tarea actualizada | 400 `invalid_status` (`handlers.ts:251-260`); 404 `not_found` (`handlers.ts:272`); 403 | fixture |
| POST | `/v1/work-orders` | admin_ph, staff (D-1) | `{ title, priority, asset_id?, vendor_id?, contract_id?, task_id? }` | 201 OT | 400 validación; 409 transición inválida (RN-6); 403 | planeado |
| PATCH | `/v1/work-orders/:id` | admin_ph, staff (D-1) | `{ status }` | 200 OT | 400 `invalid_status`; 404; 409 transición; 403 | planeado |

**Idempotency-Key:** no aplica a las rutas actuales (no hay escritura financiera ni de pago). Si `POST /v1/work-orders` llevar costo o vincularse a pago de proveedor (M24), aplicarlo y registrar D-n.

---

## 7. Eventos

Subjects propuestos según [plataforma-comunicaciones-notificaciones-eventos.md](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md) (`:49-51`, `:88-91`) y [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md). Todos son **planeados**; no hay outbox ni consumidor de M11 en código.

| Evento | Productor | Consumidor | Estado |
|---|---|---|---|
| `pqrs.case.created.v1` | M5 | M11 (roteamento), comunicaciones | Planeado (`plataforma-…-eventos.md:88`) |
| `workforce.task.assigned.v1` | M11 | comunicaciones (operativa) | Planeado (`:91`) |
| `workforce.task.completed.v1` | M11 | comunicaciones (operativa) | Planeado (`:91`) |
| `workforce.work_order.status_changed.v1` | M11 | comunicaciones; M7 (bloqueo por OT preventiva) | Planeado (D-1; `submodulo-enrutamiento…md:50`) |

Consumidores: escriben solo en sus tablas y en `processed_event` (`plataforma-…-eventos.md:42`, `:105`). Dedupe por `event_id`.

---

## 8. Requisitos no funcionales

### 8.1 Específico de Colombia (no reaprovechable)

- Ley 675 de 2001 (gobierno de la propiedad horizontal): obligaciones de mantenimiento de zonas comunes; plazos y contenido de respuesta. Sin fuente citada para plazos de OT → `[PENDENTE-ASESOR]` (Q-3).
- Ley 1581 de 2012 (Habeas Data): autorización, finalidad, conservación limitada de fotos, notas y `task_activity` con datos de residentes y colaboradores; referencia: [debate-legal.md](../../programa/debates/debate-legal.md) (`:69`). Plazos de retención → `[PENDENTE-ASESOR]` (Q-1, Q-2).
- PQRS (Ley 1755 de 2015 y práctica PH): tipos y plazos viven en [matriz-pqrs-tipos-plazos.md](../../product/matriz-pqrs-tipos-plazos.md); texto legal solo por dictamen (G-LEGAL-PQRS). M11 no codifica plazos.
- Zona horaria `America/Bogota`; locale `es-CO` (copy de UI en `apps/web/src/locales/es-CO.ts:75`, `:86-87`).

### 8.2 Reaprovechable en otros países de LATAM

- Modelo de tareas, OT, estados, RBAC, `task_activity` y eventos: sin constantes de país.
- Tipos de activo, prioridades y origen de tarea: datos de configuración.
- Zona horaria, idioma y moneda: datos por `country_code`, no código.
- Regla de plazo legal: tabla `jurisdiction_rule` (planeado: `country_code`, `rule_key`, `value`, `source_ref`, `estado`), con `[PENDENTE-ASESOR]` en cada valor no verificado.
- Integración de pago, fiscal, documento o banco: **no aplica en M11**. Costos, facturas y proveedor pasan por M24/M16; cuando entren, referenciar [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md).

### 8.3 Operación

- Disponibilidad SaaS 99,5 % mensual (excluye ventana de mantenimiento): propuesta SD, [debate-sd.md](../../programa/debates/debate-sd.md) (`:40`).
- Latencia API p95 < 800 ms en lectura de tablero: propuesta SD (`:40`).
- RPO 24 h y RTO 4 h: propuesta SD (`:40`).
- Sin PII en logs; trazas con `X-Request-Id`: propuesta SD (`:56`).
- Auditoría append-only: `task_activity` (sección 5.3).
- Límite de página y tamaño de foto: D-n no definido (Q-4).

---

## 9. Estado real

| Elemento | Path:line | Evidencia |
|---|---|---|
| Rutas GET/PATCH | `apps/api/src/app.ts:162-167` | fixture |
| Listado con roles | `apps/api/src/modules/operations/handlers.ts:216-228` | fixture |
| PATCH con validación de estado | `apps/api/src/modules/operations/handlers.ts:230-278` (`:251-260`) | fixture |
| PQRS → M11 (regex) | `apps/api/src/modules/operations/routing.ts:34-39`; `handlers.ts:97-106` | fixture |
| Tipo y tabla de WorkTask | `apps/api/src/modules/operations/store.ts:56`; `apps/api/src/db/schema.ts:607` | parcial |
| `createPqrs` persiste el caso, sin crear WorkTask | `apps/api/src/modules/operations/store.ts:224` | parcial |
| Listado y PATCH de estado persistidos | `apps/api/src/modules/operations/store.ts:313`, `:319`; `handlers.ts:237`, `:251` | parcial |
| Schema de contrato | `packages/contracts/src/workforce.ts:3-18`, `:20-22` | real (contrato) |
| Test PQRS → M11 | `apps/api/src/modules/e2-operations-slice.test.ts:31-49` | fixture |
| Test admin lista y PATCH → 200 | `apps/api/src/modules/e2-operations-slice.test.ts:74-96` | fixture |
| Pantalla admin de tareas | `apps/web/src/App.tsx:70`; `apps/web/src/pages/AdminTareasPage.tsx` (lista, sin PATCH) | fixture |
| Label de menú | `apps/web/src/locales/es-CO.ts:75` | real (copy) |
| Tablas `work_task`, `work_order`, `task_activity` | No existe en `apps/api/src/db/schema.ts` | ausente |
| `POST /v1/work-orders` | No existe | ausente |
| Máquina de estados y validación de transición | No existe | ausente |
| RLS real en tablas de M11 | No existe (G-TENANT) | ausente |

Lacunas reales: sin 404 probado; sin test de 400 `invalid_status`; sin tarea desde PQRS; sin RBAC de proveedor; sin persistencia.

---

## 10. Pruebas

| ID | Prueba | Cubre | Estado |
|----|--------|-------|--------|
| T-1 | PATCH con status fuera del enum → 400 `invalid_status` | RN-1 | planeado (sin test hoy) |
| T-2 | PATCH con id inexistente → 404 `not_found` | US-2 | planeado (sin test hoy) |
| T-3 | PQRS con asunto de mantenimiento → `routed_to = "M11"` | RN-4 | existe (`e2-operations-slice.test.ts:31-49`) |
| T-4 | PQRS de mantenimiento crea tarea con `source_type = pqrs` | US-3, RN-10 | planeado (bloqueado por D-3) |
| T-5 | PQRS duplicada no crea segunda tarea | RN-10 | planeado |
| T-6 | Transición inválida de OT (`closed` → `open`) → 409 | RN-6 | planeado (bloqueado por D-1) |
| T-7 | OT sin `title` → 400; `asset_id` nulo aceptado | US-4 | planeado (bloqueado por D-2) |
| T-8 | Lectura de tareas de otro `coproperty_id` → vacío | RN-5, G-TENANT | planeado (test de fuga, `debate-cto.md` `:205`) |
| T-9 | Rol `porteria` no puede PATCH | RN-2, RN-3 | planeado |

---

## 11. Debate y decisiones

### 11.1 Debate por papel

Cada papel registra posición o "sin impacto" con motivo. Debate de simulación; no es decisión del CEO.

| Papel | Posición sobre M11 | Fuente | Impacto |
|---|---|---|---|
| CEO | Decide D-1, D-2, D-3, D-4, D-5. No se decide aquí. | Sección 11.2 | Alto |
| CTO | RLS por `coproperty_id` (ADR-001) como control primario; test de fuga en CI; jobs con `SET` explícito. App Campo offline: Q-5. | [debate-cto.md](../../programa/debates/debate-cto.md) (`:17`, `:35`, `:205`) | Alto |
| SD | NFR de disponibilidad, latencia, RPO/RTO y logs sin PII (sección 8.3). | [debate-sd.md](../../programa/debates/debate-sd.md) (`:40`, `:56`) | Medio |
| SA | Eventos vía outbox y consumidor idempotente con `processed_event` para `pqrs.case.created.v1` y `workforce.task.*`. | [plataforma-…-eventos.md](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md) (`:42`, `:88-91`, `:105`) | Medio |
| DP | Dato de colaborador, vendor y fotos de evidencia; retención y minimización pendientes de asesor. Sin posición específica de M11 en `debate-dp.md`. | Q-1, Q-2 | Medio |
| CPO | Estados de tablero conflictivos (3 en debate-cpo vs 5 en código y kanban); decisión provisoria PWA Campo única con roles. | [debate-cpo.md](../../programa/debates/debate-cpo.md) (`:214-243`, `:232`, `:340`) | Alto |
| CFO | Sin impacto directo: costo, compras y facturas quedan en M24/M16; M11 no registra valores monetarios. | Sección 14 | Bajo |
| COO | Modelo OT, `asset_id` nullable, debounce MQTT 15 min, SLA de emergencia < 2 h (propuesta operacional). | [debate-coo.md](../../programa/debates/debate-coo.md) (Rodada 3, `:91-111`) | Alto |
| CMO | Sin impacto: M11 no tiene copy de marketing; el banner de PQRS vive en M5. | [matriz-pqrs-tipos-plazos.md](../../product/matriz-pqrs-tipos-plazos.md) (`:42`) | Bajo |
| CHRO | Tablero P1–P2, agenda, `TaskActivity` y vínculo con turnos; `staff_id` único. | [debate-chro.md](../../programa/debates/debate-chro.md) (`:91-130`, `:134-168`, `:148`) | Alto |
| CCO | Sin impacto directo: no hay marketplace en M11; proveedores quedan en M24 (D-5 conflicto de IDs). | [catalogo-modulos.md](../../programa/catalogo-modulos.md) (`:61`) | Bajo |
| CCS | Impacto bajo: PQRS de mantenimiento se confirman a residente vía comunicaciones (evento `pqrs.case.created.v1`); la OT no cambia el ticket SAC. | [plataforma-…-eventos.md](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md) (`:88`) | Bajo |
| CSO | Incidentes de seguridad → M21; OT post-cierre de M21 hacia M11. PQRS de seguridad no van a portería por defecto. | [debate-cso.md](../../programa/debates/debate-cso.md) (`:144`, `:150`); [submodulo-enrutamiento…md](../../product/submodulo-enrutamiento-novedades-m5-m21-m11.md) (`:36`) | Medio |
| Legal | Ley 675, Ley 1581 y PQRS: plazos y retención son `[PENDENTE-ASESOR]`. Sin parecer en esta spec. | [debate-legal.md](../../programa/debates/debate-legal.md) (`:7`, `:69`); [matriz-pqrs…md](../../product/matriz-pqrs-tipos-plazos.md) (`:50`, `:57`) | Alto |
| Crítico | C-1 a C-5 (sección 11.4). E5 "GO condicionado G-TENANT". | [debate-critic.md](../../programa/debates/debate-critic.md) (`:329`) | Alto |

### 11.2 Decisiones D-n

| ID | Decisión | Fuente(s) | Estado |
|----|----------|-----------|--------|
| D-1 | Modelo de estados de tarea y OT: 5 estados kanban de producto (`submodulo-enrutamiento-novedades-m5-m21-m11.md:44`: Por hacer · En curso · En revisión · Hecho · Bloqueado), que prevalecen sobre 3 estados (debate-cpo) e OT de 6 estados (spec antigua, sem fonte) (D-O3 §4). `workforce.ts:7-13`: conferir nomes; divergência = defeito-código (D-O4, CTO). | `submodulo…md:44`; `workforce.ts:7-13`; `debate-cpo.md:232` | resolvido (produto); defeito-código se o código divergir |
| D-2 | ¿Tarea y OT son entidades separadas o una sola? | `modulo-personal-colaboradores.md` (WorkTask, `:193`); `debate-coo.md` (`:91-111`) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): entidade única work_task com tipo (tarefa ou OT): a migração já tem work_task; evita duas entidades para o mesmo fluxo |
| D-3 | ¿PQRS de mantenimiento crea WorkTask (OT, `source_type: pqrs`) o solo `routed_to = "M11"`? | `submodulo…md:35` (produto: filtración/ascensor/SST → OT M11); código sin WorkTask (`handlers.ts:97-106`; `dev-fixtures.ts:370-387`) | resolvido (produto, D-O3 §4); lacuna de código = defeito-código (D-O4, CTO) |
| D-4 | ID de patrimonio: M23 (`catalogo-modulos.md:60`, D-O3 §5); M15 (`debate-coo.md:103`) perde o ID; novo ID livre por LotFontes. | `catalogo-modulos.md:60`; `debate-coo.md:103`; `debate-coo-detalle-es-co.md:120` | resolvido (catálogo) |
| D-5 | IDs duplicados em catálogo: M15 (citofonía `:52` vs patrimonio `:267`), M16 (documentos `:53` vs proveedores `:268`), M24 (`:61`), M26 (seguros `:63` vs MQTT `:256`). Catálogo prevalece; perdedores recebem ID livre (D-O3 §5). | [catalogo-modulos.md](../../programa/catalogo-modulos.md) | resolvido (catálogo); IDs novos por LotFontes |
| D-6 | SLA de emergencia < 2 h: propuesta operacional, sin fuente legal. | `debate-coo.md` (`:91-111`) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): 2 h como padrão operacional, configurável por conjunto: proposta operacional sem fonte legal, marcada como configurável |
| D-7 | Debounce MQTT de 15 min (G-OPS-02). | `debate-coo.md` (`:109`); `critico-consolidado.md` (`:33`) | pendente CEO + COO |
| D-8 | ¿Proveedor (vendor) accede a la app con alcance limitado en M11? | `modulo-personal-colaboradores.md` (`:47`, `:52-53`) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): fornecedor sem acesso à app do M11 na v1; atendimento via M43 ou admin PH: escopo mínimo de acesso para terceiro |
| D-9 | MQTT, hardware de portería y cerraduras fuera de M11 (M12; G-HW-OEM). | Sección 14 | pendente CEO + CTO |
| D-10 | App Campo nativa fuera de M11; PWA Campo es la decisión provisoria de producto. | [modulo-apps-moviles-nativas.md](../../product/modulo-apps-moviles-nativas.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): app Campo nativa fora do M11; PWA Campo é a decisão de produto: já é a decisão provisória do produto |
| D-11 | Costo, compras, facturas y pagos fuera de M11 (M24, M16). | Sección 14; `debate-cfo` | pendente CEO + CFO |
| D-12 | Calendario preventivo y bloqueo de M7 por OT fuera de M11. | [submodulo-enrutamiento-novedades-m5-m21-m11.md](../../product/submodulo-enrutamiento-novedades-m5-m21-m11.md) | pendente CEO + CPO |
| D-13 | Cálculo de cumplimiento legal de plazos PQRS (`[PENDENTE-ASESOR]`, Q-3). | [matriz-pqrs-tipos-plazos.md](../../product/matriz-pqrs-tipos-plazos.md) | pendente asesor |

### 11.3 Conflictos de fuente

- **Estados:** código `todo|in_progress|in_review|done|blocked` vs kanban "Por hacer · En curso · En revisión · Hecho · Bloqueado" (coincide en sentido) vs debate-cpo (3 estados) vs spec antigua de OT (6 estados). Registrado en D-1; no se escoge.
- **PQRS → tarea:** [submodulo…md:35](../../product/submodulo-enrutamiento-novedades-m5-m21-m11.md) pide tarea; código solo enruta. Registrado en D-3.
- **IDs:** D-4 y D-5.

### 11.4 Crítico (C-n)

| ID | Hallazgo | Fuente | Acción |
|----|----------|--------|--------|
| C-1 | E5 "GO condicionado G-TENANT"; sin RLS real, M11 no pasa a GA. | [debate-critic.md](../../programa/debates/debate-critic.md) (`:329`) | Bloqueo de GA |
| C-2 | Existe `work_task` en Postgres, pero sin tabla de OT ni de actividad; sin validación de transición de estado. | `apps/api/src/db/schema.ts:607`; `store.ts:319` | Crear OT y actividad tras D-1/D-2 |
| C-3 | PQRS → M11 sin WorkTask: critério "crea tarea" del submódulo no tiene evidencia. | `handlers.ts:97-106` | Registrar como lacuna real (D-3) |
| C-4 | MQTT y debounce dependen de G-OPS y G-HW-OEM. | `critico-consolidado.md` (`:33-34`, `:186`) | Fuera de E5 |
| C-5 | Duplicidad de IDs en catálogo (D-4, D-5). | `catalogo-modulos.md` | Resolver antes de cerrar IDs de backlog |

---

## 12. Preguntas abiertas

| ID | Pregunta | Dueño | Plazo |
|----|----------|-------|-------|
| Q-1 | ¿Plazo de retención de fotos y notas de evidencia de mantenimiento? `[PENDENTE-ASESOR]` (Ley 1581, `debate-legal.md:69`). | Asesor legal | Antes de E5 |
| Q-2 | ¿Base legal y retención de datos de colaboradores y vendors en `work_task` y `task_activity`? `[PENDENTE-ASESOR]` (`modulo-personal-colaboradores.md:130`). | Asesor legal + DP | Antes de E5 |
| Q-3 | ¿Plazos y textos de respuesta a PQRS de mantenimiento? `[PENDENTE-ASESOR]` (`matriz-pqrs…md:50`, G-LEGAL-PQRS). | Asesor legal | Antes de E1/E5 |
| Q-4 | ¿Límite de página para listados y tamaño máximo de foto? | CTO | Antes de E5 |
| Q-5 | ¿Staff opera sin conexión en App Campo? Ver [modulo-apps-moviles-nativas.md](../../product/modulo-apps-moviles-nativas.md). | CTO + CPO | Antes de E5 |
| Q-6 | ¿Autenticación por PIN de staff (UX-D6, `catalogo-modulos.md:131`) cumple el modelo de sesión de ADR-001? | CTO + CPO | Antes de E5. CPO: PIN só como step-up sobre sessão ADR-001 ([DC-6](../../programa/decisoes-cpo-2026-12-09.md)); CTO valida |

---

## 13. Riesgos

| ID | Riesgo | Mitigación |
|----|--------|------------|
| R-1 | Divergencia de estados entre código, kanban y debate-cpo (D-1). | Decidir D-1 antes de migrar tabla. |
| R-2 | PATCH sin máquina de estados permite saltos inválidos (RN-6). | Validación de transición y test T-6. |
| R-3 | PQRS → M11 sin tarea deja la queja sin seguimiento operativo (D-3). | Decidir D-3 y test T-4. |
| R-4 | Sin RLS real, fuga entre conjuntos (G-TENANT). | Test de fuga T-8 en CI. |
| R-5 | MQTT y debounce dependen de hardware y operación (G-OPS, G-HW-OEM). | Fuera de E5. |

---

## 14. Fuera de escopo

- MQTT y hardware de portería (M12; G-HW-OEM; D-9).
- App Campo nativa (D-10).
- Costo, compras, facturas y pagos (M24, M16; D-11).
- Patrimonio y activos (M15 o M23; D-4).
- Calendario preventivo y bloqueo de M7 (D-12).
- Cálculo de cumplimiento legal de plazos (`[PENDENTE-ASESOR]`; D-13).

---

## 15. Backlog

Formato `<ID>-<n>`. Épica E5 según [catalogo-modulos.md](../../programa/catalogo-modulos.md) (`:103`). Dependencia de gate indicada.

| ID | Ítem | Épica | Dependencia de gate |
|----|------|-------|---------------------|
| M11-1 | Test PATCH status inválido → 400 (T-1) | E5 | G-TENANT |
| M11-2 | Test PATCH 404 (T-2) | E5 | G-TENANT |
| M11-3 | Decidir D-1 y D-2 (modelo de estados y entidades) | E5 | Decisión CEO |
| M11-4 | Migración `work_task`, `task_activity` con RLS (sección 5) | E5 | G-TENANT |
| M11-5 | Decidir D-3 y crear tarea desde PQRS (RN-10, T-4, T-5) | E5 | D-3 + G-LEGAL-PQRS |
| M11-6 | `POST /v1/work-orders` con validación de transición (T-6, T-7) | E5 | D-1, D-2 |
| M11-7 | Test de fuga cross-tenant para M11 (T-8) | E5 | G-TENANT |
| M11-8 | RBAC de vendor y colaborador (T-9 y D-8) | E5 | D-8 + G-TENANT |
| M11-9 | Eventos `workforce.task.*` vía outbox (sección 7) | E5 | ADR-020 |
| M11-10 | Origen MQTT con debounce 15 min (RN-7) | E2 (fuera de E5) | G-OPS, G-HW-OEM |
