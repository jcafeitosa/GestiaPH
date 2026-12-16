---
modulo: M11
estado: parcial
completude: 45
dono: SD
prioridade: P1
---

# M11 Mantenimiento (tablero de tareas y órdenes de trabajo): spec técnica

> **Estado auditado (2026-12-12):** `parcial` · 45% · P1 · dono SD — [índice único de módulos](../../modulos/README.md). Tarefas list/patch/atribuir + work-order 0105; sem preventivos completos, evidência fotográfica ou SLA. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.
> **D19 (Julio, 2026-12-12) check-points/manutenção:** QR é o padrão, NFC também vale; leitura só pelo app da plataforma, offline, PIN sem email — o QR do ativo é compartilhado com a manutenção preventiva. Regra no corpo: RN-16 de [M21](M21-seguridad-conjunto.md) (dono do check-point); em M11 a mesma placa abre o checklist de manutenção do ativo, sem código paralelo.

Status: `parcial` (evidência: tabela `work_task` com RLS na migration `0013_operations_tenant_tables.sql`, colunas e histórico `work_task_event` na migration `0105_work_order_persistence.sql`, acesso por `operations/store.ts`, máquina de estados em `operations/work-order-policy.ts`, isolamento em `operations/tenant-isolation.test.ts`; sem MQTT, preventivos nem OT completas, sem tabela `work_order`) · Preparação: `bloqueado` (G-OPS e G-HW-OEM para MQTT/GA; G-TENANT `cumplido` etapa 1/E0.2, ver §2; dono: CEO para D-1 a D-12; asesor legal para Q-1 a Q-3 e D-13) · Jurisdição: CO · Épica: E5 · Catálogo: [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) (fila `M11`, App Campo / PWA Campo, UX-D6)

Convenção: "fixture" = rota e persistência existem só em memória (`apps/api/src/modules/domain/dev-fixtures.ts`). Listagem, mudança de status e atribuição de tarefas, criação de tarefa a partir de PQRS e histórico `work_task_event` já persistem em Postgres (ver Status). Tabelas, rotas e regras marcadas como **planejado** não existem no código. Valores sem fonte citada aparecem como `[PENDENTE-ASESOR]` ou D-n/Q-n.

---

## 1. Escopo

**Entra (implementado, persistido en Postgres):**
- Listar tareas de mantenimiento del conjunto (`GET /v1/workforce/tasks`).
- Actualizar estado y asignado de una tarea (`PATCH /v1/workforce/tasks/:id`), con máquina de estados (RN-6).
- Roteamiento de PQRS de mantenimiento a M11 (`routed_to = "M11"`).
- Crear tarea desde PQRS de mantenimiento, automática al enrutar la PQRS a M11 (RN-12; D-3). El `POST /v1/pqrs/:id/work-task` queda para casos sin tarea automática (creados sin escopo o previos al #347).
- Histórico append-only de creación y de cambio de estado o asignado (`work_task_event`).

**Entra (planejado, depende de D-1 y D-2):**
- Órdenes de trabajo (OT) con `asset_id` nullable, proveedor y contrato opcionales (tabela `work_order` ausente).

**No entra:** MQTT/hardware de portería y cerraduras (M12, G-HW-OEM); App Campo nativa (ver [modulo-apps-moviles-nativas.md](../../product/modulo-apps-moviles-nativas.md)); costo, compras y facturas (M24/M16); patrimonio (M15 o M23, ver D-4); cita de calendario preventivo (M7 bloqueo por OT, ver [submodulo-enrutamiento-novedades-m5-m21-m11.md](../../product/submodulo-enrutamiento-novedades-m5-m21-m11.md)).

Fuente de alcance: [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md) (WorkTask, TaskActivity, prioridades P1–P2 como citação de fonte) y [submodulo-enrutamiento-novedades-m5-m21-m11.md](../../product/submodulo-enrutamiento-novedades-m5-m21-m11.md) (origen PQRS → M11; kanban).

---

## 2. Bloqueos

| ID | Bloqueo | Efecto en M11 | Fuente | Estado |
|----|---------|---------------|--------|--------|
| G-TENANT | RLS real por `coproperty_id` aún no verificado en tablas de dominio | No bloquea más por sí solo la GA de E5 (staff y mantenimiento): gate `cumplido` en la etapa 1/E0.2 (no es GO de producción); la verificación por módulo sigue siendo prueba obligatoria (T-8) y la etapa 2/B' sigue como gate de go-live | Fuente canónica única del estado: [decisoes-autonomas.md §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumplido`); las copias datadas `en progreso`/`abierto` de [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) y [debate-critic.md](../../archive/2026-12/programa/debates/debate-critic.md) están superadas | cumplido |
| G-OPS | Reglas de operación (debounce MQTT, SLA de emergencia) | Bloquea rutas MQTT → OT y SLA | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (`:33`, `:88`, `:186` R48) | en progreso |
| G-HW-OEM | Integración de hardware (eventos MQTT de sensores/equipos) | Bloquea origen `mqtt` en GA | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (`:34`, `:89`) | abierto |
| D-1 a D-8 | Decisiones de producto y operación (sección 11) | Bloquean modelo de estados, OT y PQRS → tarea | Sección 11 | ver estado en sección 11.2 (D-1 y D-3 resolvidos; D-2, D-6 y D-8 aceitos; D-7 pendente) |

---

## 3. Atores, permissões e matriz de partes

Matriz según código actual (`apps/api/src/modules/operations/handlers.ts:420-562`, `work-order-policy.ts:47-57` `workTaskScope`) y planeado. Roles en `apps/api/src/auth/roles.ts:6-20`.

| Actor | Listar tareas | Cambiar estado | Asignar (`assignee_user_id`) | Crear tarea desde PQRS | Crear PQRS | Crear OT (planeado) | Fuente |
|---|---|---|---|---|---|---|---|
| `admin_ph` | Sí | Sí (cualquier tarea) | Sí | Sí (201/200) | Sí | Sí (planeado) | handlers.ts:420-562 |
| `director` | Sí | Sí (cualquier tarea) | Sí | Sí (201/200) | No | Sí (planeado) | handlers.ts:420-562 |
| `staff` | Sí | Sí (solo tareas asignadas a sí mismo; otras → 404) | No (403) | No (403) | No | Sí (planeado, D-1) | handlers.ts:420-562 |
| `porteria` | Sí (solo lectura) | No (403) | No (403) | No (403) | No | No | handlers.ts:420-432 |
| `residente` / `copropietario` | No (403) | No (403) | No (403) | No (403) | Sí | No | handlers.ts:154-205 |
| `accountant`, `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`, `revisor_fiscal` | No (403) | No (403) | No (403) | No (403) | No | No | Sin regla explícita de acceso; PATCH y POST negados por `workTaskScope` ([INFERENCE] para el listado) |
| Proveedor / vendor (`employment: vendor`) | No | No | No | No | No | Planeado, D-8 | [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md) (`:47`, `:52-53`); D-8 aceito (sin acceso en v1) |

Decisión CEO 2026-12-10 (registrada en `work-order-policy.ts`): `admin_ph` y `director` cambian el estado de cualquier tarea y pueden asignarla; `staff` solo cambia el estado de tareas asignadas a sí mismo y no asigna (migración 0030). RBAC por colaborador (solo tareas asignadas): **implementado para `staff`**; RBAC para proveedor: planeado (D-8).

---

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | defeito reparado | criar PQRS de manutenção e acompanhar pelo SAC (D21) | descrever e permitir acesso combinado | próprio caso | — | cota que financia manutenção (D20) | reabrir PQRS/SAC |
| Admin_ph/director | OT concluída no prazo | listar, asignar, mudar estado, criar tarefa de PQRS (automática ao rotear a M11 com escopo, RN-12; manual via POST para os demais) | máquina de estados RN-6 | tarefas do conjunto/carteira | asignação e prioridade | — | — |
| Staff de manutenção | tarefa clara e segura | mudar estado só da tarefa asignada a si | registrar avanço; check-point QR/NFC pelo app (D19) | tarefas próprias | execução | — | via admin_ph (pontuação/faltas com devido processo) |
| Portería | saber quem entra para reparar | leitura de tarefas | não mudar estado nem asignar | tarefas (leitura) | admitir conforme OT | — | via admin_ph |
| Consejo/contador/revisor | gasto de manutenção fiscalizado | — sem acesso direto hoje (403) | fiscalização via M35/M14 | agregado financeiro | — | — | apontar gasto sem OT |
| Proveedor/vendor | executar serviço contratado | sem acesso na v1 (D-8); OT planeado | contrato e garantia | OT asignada (planeado) | execução | recebe do condomínio via M24, nunca cota retida (D20) | via administradora/SAC |
| Plataforma (GestiaPH) | PQRS roteada a M11 rastreável | — | `routed_to` explícito, sin automación silenciosa; la tarea de M11 es automática con escopo (RN-12) | métricas de OT | — | custo da operação | — |

## 4. Historias y reglas de negocio

### Historias

| ID | Historia | Fuente | Estado |
|----|----------|--------|--------|
| US-1 | Como staff, quiero ver las tareas de mi conjunto para ejecutarlas. | `apps/api/src/modules/operations/handlers.ts:420-432` | implementado (Postgres) |
| US-2 | Como staff o admin, quiero cambiar el estado de una tarea para reflejar el avance. | `handlers.ts:434-512`; `store.ts:576` | implementado (Postgres) |
| US-3 | Como admin, quiero que una PQRS de mantenimiento aparezca como tarea en M11. | `handlers.ts:514-562`; `store.ts:635`; `routing.ts:32-34` | implementado (`POST /v1/pqrs/:id/work-task`; creación automática al enrutar a M11 con escopo de tarea (RN-12); POST manual para casos sin tarea automática (creados sin escopo o previos al #347); D-3) |
| US-4 | Como admin, quiero crear una OT con activo, proveedor y contrato opcionales. | `debate-coo.md` Rodada 3 (`:91-111`) | planeado (D-1, D-2; `work_order` ausente) |
| US-5 | Como admin, quiero que cada cambio de estado quede registrado con actor y fecha. | `store.ts:576-623`; migration `0105` (`work_task_event`) | implementado (`work_task_event`, ver 5.3) |

### Reglas de negocio

| ID | Regla | Fuente | Estado |
|----|-------|--------|--------|
| RN-1 | `PATCH` acepta solo `todo`, `in_progress`, `in_review`, `done`, `blocked`; otro valor → 400 `invalid_status`. | `handlers.ts:434-512`; `packages/contracts/src/workforce.ts:3-9` | implementado; test T-1 |
| RN-2 | `PATCH` solo para `admin_ph` y `director` (cualquier tarea) y `staff` (solo tareas asignadas a sí mismo, sin asignar). Otros roles → 403 `forbidden_role`. Tarea de otro, o no asignada a `staff` → 404 `not_found`. | `work-order-policy.ts:47-57`; `handlers.ts:434-512`; decisión CEO 2026-12-10; migración 0030 | implementado; tests T-9 y de `staff` en `work-task-persistence.test.ts` |
| RN-3 | `GET` solo para `admin_ph`, `director`, `staff` o `porteria`. Otros roles → 403 `forbidden_role`. | `handlers.ts:420-432` | implementado; test T-9 |
| RN-4 | PQRS con asunto de mantenimiento (ascensor, filtración, fuga, agua, aire, mantenimiento, avería, eléctrico, gas, SST) → `routed_to = "M11"`. | `routing.ts:32-34` (`suggestsWorkOrderFromSubject`); `handlers.ts:197-200` | implementado; test T-3 |
| RN-5 | Listado y escritura filtrados por `coproperty_id` del contexto. | `store.ts` (`withTenantContext`); RLS en `work_task` y `work_task_event` (migraciones 0013 y 0105) | implementado; GA sigue regido por G-TENANT |
| RN-6 | Transición de estado válida según la matriz de la sección 5.4 (`TRANSITIONS`). Transición inválida → 409 `invalid_transition`; se registra solo si cambia. | `work-order-policy.ts:21-30`; `store.ts:576-623` | implementado con matriz `PROPOSTA-WORKER`, pendente revisão CEO (revogável); tests T-6 |
| RN-7 | Debounce de eventos MQTT de 15 minutos antes de crear OT. | `debate-coo.md` Rodada 3 (`:109`) | planeado, D-7 |
| RN-8 | Asignación de emergencia en menos de 2 horas. | `debate-coo.md` Rodada 3 (`:91-111`) | proposta operacional, D-6 (no es regla legal) |
| RN-9 | Plazo legal de respuesta a PQRS: no se codifica en M11. | [matriz-pqrs-tipos-plazos.md](../../product/matriz-pqrs-tipos-plazos.md) (`:42`, `:50`, `:57`) | `[PENDENTE-ASESOR]` (Q-3) |
| RN-10 | Una PQRS genera como máximo una tarea (automática al enrutar a M11, RN-12, o por POST) (`source_type = pqrs`, `source_id` = id de la PQRS). Respuesta 201 con `created: true` la primera vez; 200 con `created: false` si ya existe. Una segunda llamada con prioridad distinta devuelve la prioridad original; no modifica la tarea existente. | Anti-patrón de duplicidad sin `linked_id`: [submodulo-enrutamiento-novedades-m5-m21-m11.md](../../product/submodulo-enrutamiento-novedades-m5-m21-m11.md) (`:39`); `store.ts` (advisory lock por caso, búsqueda y unicidad por `pqrs_id` mediante `work_task_pqrs_unique`) | implementado; tests T-5 |
| RN-11 | Una tarea puede llevar la ventana de área que bloquea en M7 (triplo atómico `area_id`/`starts_at`/`ends_at`, migración 0141): todo nulo = la OT no bloquea reservas; completo y válido = mientras la tarea no esté `done`, existe su fila `reservation_blackout source='work_order'` (vínculo `work_task_id`, una por tarea) creada/actualizada al crear o activar (`POST /v1/pqrs/:id/work-task`, `PATCH`) y borrada al concluir (`done`) o al limpiar el triplo. Triplo parcial, rango invertido o fecha inválida → 400 `invalid_window`; área inexistente en el conjunto → 404 `unknown_area`. En una llamada repetida a `POST /v1/pqrs/:id/work-task` (RN-10) la ventana tampoco se modifica. | `work-order-policy.ts` (`checkWorkOrderWindow`, `workOrderBlackout`); `store.ts` (`syncWorkOrderBlackout`); decisión D-12 cerrada para #867 | implementado; tests `work-order-blackout-db.test.ts` y unitarios en `work-order-policy.test.ts` |
| RN-12 | Enrutar una PQRS a M11 con un creador que tiene escopo de tarea (`workTaskScope(roles, true)`) crea la tarea de mantenimiento en la misma transacción que la PQRS (`source_type = pqrs`, prioridad `routine`, título con el radicado). Sin la opción (creador sin escopo de tarea), la PQRS queda enrutada sin tarea; el POST manual (RN-10, también gated por workTaskScope) la crea después, para casos creados sin escopo o previos al #347. Un fallo al crear la tarea lanza error dentro de la transacción y revierte la PQRS; no hay test de fallo forzado todavía (gap abierto, #1052). El actor es el humano que enruta; el enrutado automático futuro debe usar un actor de sistema, nunca el residente. La prioridad sube a `emergency` (SLA D-6) solo cuando la categoría indique emergencia; hoy ninguna categoría la indica, y un campo de prioridad en PQRS queda pendiente en #1053. | `store.ts` (`createPqrs`, `insertPqrsWorkTask`); `handlers.ts` (`autoWorkTask`); decisión CEO #347 (2026-12-16) | implementado; tests T-10 en `pqrs-auto-task.test.ts` |

---

## 5. Modelo de datos

Hoy existen en Postgres `work_task` (`apps/api/src/db/schema.ts:1028`, migration `0013_operations_tenant_tables.sql`, con RLS por `coproperty_id`; columna `assignee_user_id` por `0030`; columna `pqrs_id` y restricciones por `0105`) y `work_task_event` (`schema.ts:1226`, migration `0105`). No existe tabla `work_order`. La tabla `work_order` (5.2) es **planeada**.

Clave de tenant: `coproperty_id uuid not null` en todas las tablas de dominio, con RLS por `current_setting('app.coproperty_id')` ([ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md)). `country_code` (ISO 3166-1 alfa-2, valor `CO`) en entidades con valor o regla de jurisdicción.

### 5.1 `work_task` (implementado; `apps/api/src/db/schema.ts:1028-1066`; forma base en `packages/contracts/src/workforce.ts:3-18`)

| Columna | Tipo | Nulo | PII | Nota |
|---|---|---|---|---|
| id | text | no | No | PK compuesta con `coproperty_id`. Tarea de PQRS: UUID independiente de la PQRS |
| coproperty_id | uuid | no | No | Tenant, RLS |
| title | text | no | Posible | Puede contener datos de residente; no copiar a logs. Tarea de PQRS: solo el radicado |
| status | text (check) | no | No | `todo`, `in_progress`, `in_review`, `done`, `blocked` (D-1) |
| priority | text (check) | no | No | `routine`, `high`, `emergency` |
| source_type | text (check) | no | No | `manual`, `pqrs`, `mqtt`, `inspection`, `preventive_plan` (`work_order` pendiente, D-2) |
| source_id | text | sí | No | En tarea de PQRS, el id de la PQRS |
| pqrs_id | text | sí | Indirecto | FK compuesta a `pqrs(coproperty_id, id)`; solo con `source_type = pqrs` (check `work_task_pqrs_link_check`) |
| assignee_user_id | text | sí | Indirecto | Usuario asignado (migración 0030) |
| due_at | timestamptz | sí | No | Plazo; en tarea `emergency` de PQRS = `created_at` de la PQRS + 2 h (D-6). Zona `America/Bogota` en UI |
| area_id | text | sí | No | Área común que la OT bloquea en M7 (RN-11); FK compuesta a `common_area(coproperty_id, id)` con `ON DELETE restrict` (migración 0141). Nulo con el triplo completo |
| starts_at | timestamptz | sí | No | Inicio de la ventana bloqueada (RN-11); `starts_at < ends_at` cuando el triplo está presente (`work_task_area_window_check`) |
| ends_at | timestamptz | sí | No | Fin de la ventana bloqueada (RN-11) |

Nota: el esquema no tiene columnas `country_code`, `created_at` ni `updated_at` en `work_task`; quedan como pendiente de modelo (sin decisión registrada).

Índices y restricciones: PK `(coproperty_id, id)`; índice único parcial `work_task_pqrs_unique` sobre `(coproperty_id, pqrs_id) WHERE pqrs_id IS NOT NULL` (RN-10; `createTaskFromPqrs` busca la tarea existente por `pqrs_id` y usa este índice para garantizar unicidad). Índices `(coproperty_id, status)` y `(coproperty_id, assignee_user_id)`: planeados, no verificados en el esquema.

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

### 5.3 `work_task_event` (implementado, append-only; migration `0105_work_order_persistence.sql`; `apps/api/src/db/schema.ts:1226`)

Decisión de implementación: `task_activity` renomeada para `work_task_event` (decisão de implementação, revogável pelo CEO).

| Columna | Tipo | Nulo | PII | Nota |
|---|---|---|---|---|
| seq | bigint identity | no | No | PK |
| coproperty_id | uuid | no | No | Tenant, RLS (`FORCE ROW LEVEL SECURITY`) |
| work_task_id | text | no | No | FK compuesta a `work_task(coproperty_id, id)` |
| event_type | text (check) | no | No | `created` o `status_changed` |
| from_status / to_status | text (check) | sí / no | No | Transición; `from_status` nulo en `created` |
| from_assignee_user_id / to_assignee_user_id | text | sí | Indirecto | Asignado antes y después |
| actor_user_id | text | no | Indirecto | Quién hizo el cambio |
| occurred_at | timestamptz | no | No | Por defecto `now()` |

Append-only: trigger `work_task_event_append_only` (BEFORE UPDATE OR DELETE, para todos los roles, incluido el dueño) y grants `SELECT, INSERT` para `gestiaph_app`. TRUNCATE no lo bloquea el trigger; el rol de app no lo tiene.

Escritura solo en `store.ts`: `createTaskFromPqrs` (evento `created`) y `changeWorkTaskStatus` (evento `status_changed` al cambiar estado o responsable; si cambia solo el responsable, `from_status` y `to_status` son iguales. Un rechazo no escribe histórico).

Fuente: [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md) (TaskActivity, `:193`); "saber quién hizo qué y cuándo" en [debate-chro.md](../../archive/2026-12/programa/debates/debate-chro.md) (`:106`).

### 5.4 Matriz de transiciones (`TRANSITIONS`, `apps/api/src/modules/operations/work-order-policy.ts:21-27`)

Pendente revisão CEO (revogável). Matriz tal como está en el código; no incluye transiciones nuevas.

| Desde | Hacia permitido |
|---|---|
| `todo` | `in_progress`, `blocked` |
| `in_progress` | `in_review`, `done`, `blocked` |
| `in_review` | `done`, `blocked` |
| `blocked` | `in_progress` |
| `done` | (ninguna; reabrir solo por el residente dentro del plazo, con traza de auditoría, sin ruta aún) |

Decisión CEO 2026-12-11 (revocable): matriz solo hacia adelante. Movimientos hacia atrás devuelven 409 `invalid_transition`.

Mismo estado: `checkWorkTaskTransition` lo acepta, pero `changeWorkTaskStatus` lo rechaza con 409 `invalid_transition` salvo que cambie el asignado. Un cambio solo de asignado se registra como `status_changed` con `from_status == to_status`.

---

## 6. API

Estado real: rutas en `apps/api/src/app.ts:384-386` (POST work-task) y `app.ts:439-444` (GET/PATCH tareas). Handlers en `apps/api/src/modules/operations/handlers.ts:420-562`. Errores de sesión: 401 `unauthenticated`; sin membresía en el conjunto: 403 `forbidden_coproperty`. Lo demás es planeado.

| Método | Ruta | Actor | Entrada | Respuesta | Errores | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/workforce/tasks` | admin_ph, director, staff, porteria | Contexto de sesión (`coproperty_id`) | 200 `{ items }` (`workTasksListSchema`, `packages/contracts/src/workforce.ts:17-22`) | 401; 403 `forbidden_role` (resto de roles, `handlers.ts:420-432`) | implementado (Postgres) |
| PATCH | `/v1/workforce/tasks/:id` | admin_ph, director (cualquier tarea); staff (solo asignadas a sí mismo, sin asignar) | `{ status, assignee_user_id?, area_id?, starts_at?, ends_at? }` (`workTaskPatchBodySchema`; ventana atómica RN-11: los tres para fijarla, los tres `null` para limpiarla, ausente conserva) | 200 `{ task }` | 400 `invalid_json`, `invalid_payload` (cuerpo no objeto o `assignee_user_id` no string/null), `invalid_status`, `invalid_assignee` (el responsable no es miembro activo de la copropiedad), `invalid_window` (ventana parcial, invertida o fecha inválida, RN-11); 401; 403 `forbidden_role` (porteria, accountant, residente, y staff que envía `assignee_user_id`); 404 `not_found` (tarea inexistente, de otro conjunto, o no asignada a staff), `unknown_area` (área inexistente en el conjunto, RN-11); 409 `invalid_transition` (transición no permitida o mismo estado sin cambio de asignado ni de ventana); 409 `conflict` (cambio concurrente) | implementado (Postgres); tests T-1, T-2, T-6, T-8, T-9, RN-11 en `work-order-blackout-db.test.ts` |
| POST | `/v1/pqrs/:id/work-task` | admin_ph, director | `{ priority, area_id?, starts_at?, ends_at? }` (`routine`, `high`, `emergency`; `workTaskFromPqrsBodySchema`; ventana atómica opcional RN-11) | 201 `{ task, created: true }` si es nueva; 200 `{ task, created: false }` si ya existía (RN-10; conserva la prioridad original aunque la nueva llamada envíe otra) | 400 `invalid_json`, `invalid_payload`, `invalid_priority`, `invalid_window` (RN-11); 401; 403 `forbidden_role` (staff, porteria, accountant, residente); 404 `pqrs_not_found` (id inexistente o de otro conjunto, mismo cuerpo), `unknown_area` (RN-11); 409 `conflict`; 409 `pqrs_closed` (PQRS cerrada: no genera tarea nueva; una tarea existente se devuelve con 200); 422 `not_maintenance` (PQRS no enrutada a M11) | implementado (Postgres); tests T-4, T-5, RN-11 en `work-order-blackout-db.test.ts` |
| POST | `/v1/work-orders` | admin_ph, staff (D-1) | `{ title, priority, asset_id?, vendor_id?, contract_id?, task_id? }` | 201 OT | 400 validación; 409 transición inválida (RN-6); 403 | planeado; **fuera de este PR** (T-7) |
| PATCH | `/v1/work-orders/:id` | admin_ph, staff (D-1) | `{ status }` | 200 OT | 400 `invalid_status`; 404; 409 transición; 403 | planeado |

**Idempotency-Key:** no aplica a las rutas actuales (no hay escritura financiera ni de pago). Si `POST /v1/work-orders` llevar costo o vincularse a pago de proveedor (M24), aplicarlo y registrar D-n.

---

## 7. Eventos

Subjects propuestos según [plataforma-comunicaciones-notificaciones-eventos.md](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md) (`:49-51`, `:88-91`) y [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md). Salvo los `operations.*` implementados (#360, abajo), todos son **planeados**; no hay consumidor de M11 en código.

| Evento | Productor | Consumidor | Estado |
|---|---|---|---|
| `pqrs.case.created.v1` | M5 | M11 (roteamento), comunicaciones | Planeado (`plataforma-…-eventos.md:88`) |
| `workforce.task.assigned.v1` | M11 | comunicaciones (operativa) | Planeado (`:91`) |
| `workforce.task.completed.v1` | M11 | comunicaciones (operativa) | Planeado (`:91`) |
| `workforce.work_order.status_changed.v1` | M11 | comunicaciones; M7 (bloqueo por OT preventiva) | Planeado (D-1; `submodulo-enrutamiento…md:50`) |

**Implementado (#360, RF-078).** Cada mutação relevante grava o evento de catálogo na mesma transação que a linha de `work_task_event`, em `event_store` com stream `work_task:<id>`. Os nomes em código são `operations.work_task.created.v1` (tarefa criada a partir de um caso) e `operations.work_task.status_changed.v1` (cada PATCH aceito; mudança só de responsável grava `from_status = to_status`, 1:1 com o histórico). Blackouts administrativos gravam `operations.reservation_blackout.created.v1` e `.removed.v1` no stream `reservation_blackout:<id>`. Não entram no evento: título da tarefa, responsável e texto do motivo (PII, spec 5.1). Blackouts da OT (`source='work_order'`) não geram evento próprio; seguem o evento da tarefa. Os nomes `workforce.*` da tabela acima continuam planejados.

Consumidores: escriben solo en sus tablas y en `processed_event` (`plataforma-…-eventos.md:42`, `:105`). Dedupe por `event_id`.

---

## 8. Requisitos no funcionales

### 8.1 Específico de Colombia (no reaprovechable)

- Ley 675 de 2001 (gobierno de la propiedad horizontal): obligaciones de mantenimiento de zonas comunes; plazos y contenido de respuesta. Sin fuente citada para plazos de OT → `[PENDENTE-ASESOR]` (Q-3).
- Ley 1581 de 2012 (Habeas Data): autorización, finalidad, conservación limitada de fotos, notas y `work_task_event` (antes `task_activity`) con datos de residentes y colaboradores; referencia: [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) (`:69`). Plazos de retención → `[PENDENTE-ASESOR]` (Q-1, Q-2).
- PQRS (Ley 1755 de 2015 y práctica PH): tipos y plazos viven en [matriz-pqrs-tipos-plazos.md](../../product/matriz-pqrs-tipos-plazos.md); texto legal solo por dictamen (G-LEGAL-PQRS). M11 no codifica plazos.
- Zona horaria `America/Bogota`; locale `es-CO` (copy de UI en `apps/web/src/locales/es-CO.ts:75`, `:86-87`).

### 8.2 Reaprovechable en otros países de LATAM

- Modelo de tareas, OT, estados, RBAC, `work_task_event` y eventos: sin constantes de país.
- Tipos de activo, prioridades y origen de tarea: datos de configuración.
- Zona horaria, idioma y moneda: datos por `country_code`, no código.
- Regla de plazo legal: tabla `jurisdiction_rule` (planeado: `country_code`, `rule_key`, `value`, `source_ref`, `estado`), con `[PENDENTE-ASESOR]` en cada valor no verificado.
- Integración de pago, fiscal, documento o banco: **no aplica en M11**. Costos, facturas y proveedor pasan por M24/M16; cuando entren, referenciar [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md).

### 8.3 Operación

- Disponibilidad SaaS 99,5 % mensual (excluye ventana de mantenimiento): propuesta SD, [debate-sd.md](../../archive/2026-12/programa/debates/debate-sd.md) (`:40`).
- Latencia API p95 < 800 ms en lectura de tablero: propuesta SD (`:40`).
- RPO 24 h y RTO 4 h: propuesta SD (`:40`).
- Sin PII en logs; trazas con `X-Request-Id`: propuesta SD (`:56`).
- Auditoría append-only: `work_task_event` (sección 5.3).
- Límite de página y tamaño de foto: D-n no definido (Q-4).

---

## 9. Estado real

| Elemento | Path:line | Evidencia |
|---|---|---|
| Rutas GET/PATCH de tareas y POST work-task | `apps/api/src/app.ts:384-386`, `:439-444` | implementado |
| Listado con roles | `apps/api/src/modules/operations/handlers.ts:420-432` | implementado |
| PATCH con roles, asignado, transición y 404 | `apps/api/src/modules/operations/handlers.ts:434-512`; `work-order-policy.ts:21-57` | implementado |
| Crear tarea desde PQRS (POST) | `apps/api/src/modules/operations/handlers.ts:514-562`; `store.ts:635-690` | implementado |
| PQRS → M11 (regex) | `apps/api/src/modules/operations/routing.ts:32-34`; `handlers.ts:197-200` | implementado (no crea tarea por sí solo) |
| Tipo y tabla de WorkTask | `apps/api/src/modules/operations/store.ts:84`; `apps/api/src/db/schema.ts:1028` | implementado |
| `createPqrs` persiste el caso, sin crear WorkTask | `apps/api/src/modules/operations/store.ts:278` | implementado |
| Listado, PATCH de estado y asignado persistidos | `apps/api/src/modules/operations/store.ts:557-623` | implementado |
| Histórico `work_task_event` | `apps/api/src/db/schema.ts:1226`; migration `0105_work_order_persistence.sql` | implementado |
| Schema de contrato | `packages/contracts/src/workforce.ts:3-18`, `:17-41` (incluye body de POST work-task) | real (contrato) |
| Test PQRS → M11 | `apps/api/src/modules/e2-operations-slice.test.ts:33` | implementado (requiere `TEST_DATABASE_URL`) |
| Test admin lista y PATCH → 200 | `apps/api/src/modules/e2-operations-slice.test.ts:77` | implementado (requiere `TEST_DATABASE_URL`) |
| Pantalla admin de tareas | `apps/web/src/features/administracion/pages/AdminTareasPage.tsx` (lista y PATCH de estado, `reservas-tareas-api.ts:66`) | parcial (sin asignación ni POST desde PQRS en UI, no verificado) |
| Label de menú | `apps/web/src/locales/es-CO.ts:75` | real (copy) |
| Tablas `work_task`, `work_task_event` | `apps/api/src/db/schema.ts:1028`, `:1226` | implementado |
| Tabla `work_order`, `POST /v1/work-orders` | No existe | ausente |
| Máquina de estados y validación de transición | `work-order-policy.ts:21-30`; `store.ts:576-623` | implementado (matriz pendiente CEO) |
| RLS real en tablas de M11 | `work_task` (0013) y `work_task_event` (0105, `FORCE`); GA sigue regido por G-TENANT | parcial |

Lacunas reales: sin tabla ni rutas de OT; sin RBAC de proveedor (D-8); sin eventos `pqrs.case.created.v1` ni `workforce.task.*` en código (sección 7); sin preventivos ni MQTT. Los tests de persistencia y de ruta de M11 solo corren con `TEST_DATABASE_URL` (ver sección 10).

---

## 10. Pruebas

Rutas de test: `apps/api/src/modules/operations/`. Los tests marcados `TEST_DATABASE_URL` (`DB_TESTS`) solo corren con base de datos; el resto corre sin ella.

| ID | Prueba | Cubre | Archivo y estado |
|----|--------|-------|--------|
| T-1 | PATCH con status fuera del enum → 400 `invalid_status` | RN-1 | `work-task-lifecycle.test.ts:74-85` (sin base de datos) |
| T-2 | PATCH con id inexistente → 404 `not_found` | US-2 | `work-task-lifecycle.test.ts:133` (con base de datos) |
| T-3 | PQRS con asunto de mantenimiento → `routed_to = "M11"` | RN-4 | `apps/api/src/modules/e2-operations-slice.test.ts:33` (con base de datos) |
| T-4 | PQRS de mantenimiento crea tarea con `source_type = pqrs` (201) por `POST` manual, para casos sin tarea automática (creados sin escopo o previos al #347) | US-3, RN-10 | `work-task-pqrs-source.test.ts:33` (con base de datos) |
| T-5 | PQRS duplicada no crea segunda tarea (200 con `created: false`; también en concurrencia) | RN-10 | `work-task-pqrs-source.test.ts:49`, `:58` (con base de datos) |
| T-6 | Transición inválida de tarea (`todo` → `done`; `done` → `todo`; `in_review` → `in_progress`) → 409 `invalid_transition`, sin cambio de fila ni de histórico | RN-6 | `work-task-lifecycle.test.ts` (con base de datos) |
| T-7 | `POST /v1/work-orders`: OT sin `title` → 400; `asset_id` nulo aceptado | US-4 | **Fuera de este PR, pendente**: la ruta `POST /v1/work-orders` y la tabla `work_order` no existen (D-1, D-2). No hay archivo de test. |
| T-8 | Lectura y escritura de tareas de otro `coproperty_id` → vacío o 404, sin fuga de estado | RN-5, G-TENANT | `work-task-lifecycle.test.ts:228`, `:234` (con base de datos); `work-task-persistence.test.ts:662`, `:691` (con base de datos); test de fuga general `debate-cto.md` `:205` |
| T-9 | Roles `porteria`, `accountant` y residente no pueden PATCH (403) | RN-2, RN-3 | `work-task-lifecycle.test.ts:87` (sin base de datos, porteria); `:208`, `:215` (con base de datos) |
| T-10 | PQRS enrutada a M11 por quien tiene escopo de tarea crea exactamente una tarea (`source_type = pqrs`, prioridad `routine`); sin la opción autoWorkTask no crea tarea; enrutada a otro módulo no crea tarea; lectura desde otro conjunto no ve la tarea, y `POST /v1/pqrs/:id/work-task` de otro conjunto responde 404 sin escribir; el gate de rol en POST /v1/pqrs (admin_ph sí, residente no) por HTTP. Pendiente: fallo forzado y rollback (#1052) | RN-12, RN-10, G-TENANT | `pqrs-auto-task.test.ts` y `pqrs-auto-task-handler.test.ts` (con base de datos) |

---

## 11. Debate y decisiones

### 11.1 Debate por papel

Cada papel registra posición o "sin impacto" con motivo. Debate de simulación; no es decisión del CEO.

| Papel | Posición sobre M11 | Fuente | Impacto |
|---|---|---|---|
| CEO | Decide D-1, D-2, D-3, D-4, D-5. No se decide aquí. | Sección 11.2 | Alto |
| CTO | RLS por `coproperty_id` (ADR-001) como control primario; test de fuga en CI; jobs con `SET` explícito. App Campo offline: Q-5. | [debate-cto.md](../../archive/2026-12/programa/debates/debate-cto.md) (`:17`, `:35`, `:205`) | Alto |
| SD | NFR de disponibilidad, latencia, RPO/RTO y logs sin PII (sección 8.3). | [debate-sd.md](../../archive/2026-12/programa/debates/debate-sd.md) (`:40`, `:56`) | Medio |
| SA | Eventos vía outbox y consumidor idempotente con `processed_event` para `pqrs.case.created.v1` y `workforce.task.*`. | [plataforma-…-eventos.md](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md) (`:42`, `:88-91`, `:105`) | Medio |
| DP | Dato de colaborador, vendor y fotos de evidencia; retención y minimización pendientes de asesor. Sin posición específica de M11 en `debate-dp.md`. | Q-1, Q-2 | Medio |
| CPO | Estados de tablero conflictivos (3 en debate-cpo vs 5 en código y kanban); decisión provisoria PWA Campo única con roles. | [debate-cpo.md](../../archive/2026-12/programa/debates/debate-cpo.md) (`:214-243`, `:232`, `:340`) | Alto |
| CFO | Sin impacto directo: costo, compras y facturas quedan en M24/M16; M11 no registra valores monetarios. | Sección 14 | Bajo |
| COO | Modelo OT, `asset_id` nullable, debounce MQTT 15 min, SLA de emergencia < 2 h (propuesta operacional). | [debate-coo.md](../../archive/2026-12/programa/debates/debate-coo.md) (Rodada 3, `:91-111`) | Alto |
| CMO | Sin impacto: M11 no tiene copy de marketing; el banner de PQRS vive en M5. | [matriz-pqrs-tipos-plazos.md](../../product/matriz-pqrs-tipos-plazos.md) (`:42`) | Bajo |
| CHRO | Tablero P1–P2, agenda, `TaskActivity` y vínculo con turnos; `staff_id` único. | [debate-chro.md](../../archive/2026-12/programa/debates/debate-chro.md) (`:91-130`, `:134-168`, `:148`) | Alto |
| CCO | Sin impacto directo: no hay marketplace en M11; proveedores quedan en M24 (D-5 conflicto de IDs). | [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) (`:61`) | Bajo |
| CCS | Impacto bajo: PQRS de mantenimiento se confirman a residente vía comunicaciones (evento `pqrs.case.created.v1`); la OT no cambia el ticket SAC. | [plataforma-…-eventos.md](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md) (`:88`) | Bajo |
| CSO | Incidentes de seguridad → M21; OT post-cierre de M21 hacia M11. PQRS de seguridad no van a portería por defecto. | [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) (`:144`, `:150`); [submodulo-enrutamiento…md](../../product/submodulo-enrutamiento-novedades-m5-m21-m11.md) (`:36`) | Medio |
| Legal | Ley 675, Ley 1581 y PQRS: plazos y retención son `[PENDENTE-ASESOR]`. Sin parecer en esta spec. | [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) (`:7`, `:69`); [matriz-pqrs…md](../../product/matriz-pqrs-tipos-plazos.md) (`:50`, `:57`) | Alto |
| Crítico | C-1 a C-5 (sección 11.4). E5 "GO condicionado G-TENANT". | [debate-critic.md](../../archive/2026-12/programa/debates/debate-critic.md) (`:329`) | Alto |

### 11.2 Decisiones D-n

| ID | Decisión | Fuente(s) | Estado |
|----|----------|-----------|--------|
| D-1 | Modelo de estados de tarea y OT: 5 estados kanban de producto (`submodulo-enrutamiento-novedades-m5-m21-m11.md:44`: Por hacer · En curso · En revisión · Hecho · Bloqueado), que prevalecen sobre 3 estados (debate-cpo) e OT de 6 estados (spec antigua, sem fonte) (D-O3 §4). `workforce.ts:7-13`: conferir nomes; divergência = defeito-código (D-O4, CTO). | `submodulo…md:44`; `workforce.ts:7-13`; `debate-cpo.md:232` | resolvido (produto) para os 5 estados, que coincidem com o código; matriz de transições (5.4) pendente revisão CEO (revogável); defeito-código se o código divergir |
| D-2 | ¿Tarea y OT son entidades separadas o una sola? | `modulo-personal-colaboradores.md` (WorkTask, `:193`); `debate-coo.md` (`:91-111`) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): entidade única work_task com tipo (tarefa ou OT): a migração já tem work_task; evita duas entidades para o mesmo fluxo |
| D-3 | ¿PQRS de mantenimiento crea WorkTask (OT, `source_type: pqrs`) o solo `routed_to = "M11"`? | `submodulo…md:35` (produto: filtración/ascensor/SST → OT M11); fonte de código anterior: enrutamento sem WorkTask (`handlers.ts:197-200`) | resolvido (produto, D-O3 §4); implementado: tarea criada automaticamente ao enrutar a M11 por quem tem escopo (RN-12; T-10), e por `POST /v1/pqrs/:id/work-task` para os demais (T-4); `source_type = pqrs` (RN-10) |
| D-4 | ID de patrimonio: M23 (`catalogo-modulos.md:60`, D-O3 §5); M15 (`debate-coo.md:103`) perde o ID; novo ID livre por LotFontes. | `catalogo-modulos.md:60`; `debate-coo.md:103`; `debate-coo-detalle-es-co.md:120` | resolvido (catálogo) |
| D-5 | IDs duplicados em catálogo: M15 (citofonía `:52` vs patrimonio `:267`), M16 (documentos `:53` vs proveedores `:268`), M24 (`:61`), M26 (seguros `:63` vs MQTT `:256`). Catálogo prevalece; perdedores recebem ID livre (D-O3 §5). | [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) | resolvido (catálogo); IDs novos por LotFontes |
| D-6 | SLA de emergencia < 2 h: propuesta operacional, sin fuente legal. | `debate-coo.md` (`:91-111`) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): 2 h como padrão operacional, configurável por conjunto: proposta operacional sem fonte legal, marcada como configurável |
| D-7 | Debounce MQTT de 15 min (G-OPS-02). | `debate-coo.md` (`:109`); `critico-consolidado.md` (`:33`) | pendente CEO + COO |
| D-8 | ¿Proveedor (vendor) accede a la app con alcance limitado en M11? | `modulo-personal-colaboradores.md` (`:47`, `:52-53`) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): fornecedor sem acesso à app do M11 na v1; atendimento via M43 ou admin PH: escopo mínimo de acesso para terceiro |
| D-9 | MQTT, hardware de portería y cerraduras fuera de M11 (M12; G-HW-OEM). | Sección 14 | pendente CEO + CTO |
| D-10 | App Campo nativa fuera de M11; PWA Campo es la decisión provisoria de producto. | [modulo-apps-moviles-nativas.md](../../product/modulo-apps-moviles-nativas.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): app Campo nativa fora do M11; PWA Campo é a decisão de produto: já é a decisão provisória do produto |
| D-11 | Costo, compras, facturas y pagos fuera de M11 (M24, M16). | Sección 14; `debate-cfo` | pendente CEO + CFO |
| D-12 | Calendario preventivo y bloqueo de M7 por OT fuera de M11. | [submodulo-enrutamiento-novedades-m5-m21-m11.md](../../product/submodulo-enrutamiento-novedades-m5-m21-m11.md) | bloqueo de M7 decidido e implementado para #867 (2026-12-14): el feed es la tabla — M11 escribe/borra su fila `reservation_blackout source='work_order'` (RN-11, migración 0141); el calendario preventivo sigue fuera de M11 |
| D-13 | Cálculo de cumplimiento legal de plazos PQRS (`[PENDENTE-ASESOR]`, Q-3). | [matriz-pqrs-tipos-plazos.md](../../product/matriz-pqrs-tipos-plazos.md) | pendente asesor |

### 11.3 Conflictos de fuente

- **Estados:** código `todo|in_progress|in_review|done|blocked` vs kanban "Por hacer · En curso · En revisión · Hecho · Bloqueado" (coincide en sentido) vs debate-cpo (3 estados) vs spec antigua de OT (6 estados). Registrado en D-1; no se escoge.
- **PQRS → tarea:** [submodulo…md:35](../../product/submodulo-enrutamiento-novedades-m5-m21-m11.md) pide tarea; el código enruta a M11 y crea la tarea por `POST /v1/pqrs/:id/work-task` (automática al enrutar a M11 (RN-12); el POST manual queda para casos sin tarea automática (creados sin escopo o previos al #347). Registrado en D-3.
- **IDs:** D-4 y D-5.

### 11.4 Crítico (C-n)

| ID | Hallazgo | Fuente | Acción |
|----|----------|--------|--------|
| C-1 | E5 "GO condicionado G-TENANT"; sin RLS real, M11 no pasa a GA. | [debate-critic.md](../../archive/2026-12/programa/debates/debate-critic.md) (`:329`) | Bloqueo de GA |
| C-2 | Resuelto en parte: `work_task` y `work_task_event` persisten en Postgres (0013, 0030, 0105), con validación de transición (RN-6) e histórico. Pendiente: tabla de OT (`work_order`), que no existe; la matriz de transiciones espera revisión CEO. | `apps/api/src/db/schema.ts:1028`, `:1226`; `store.ts:576-623`; `work-order-policy.ts:21-30` | Crear OT tras D-1/D-2; revisión CEO de la matriz (5.4) |
| C-3 | Resuelto: `POST /v1/pqrs/:id/work-task` crea la tarea de una PQRS enrutada a M11 (`source_type = pqrs`, RN-10). La creación es automática al registrar una PQRS enrutada a M11 por quien tiene escopo de tarea (RN-12). | `handlers.ts:514-562`; `store.ts:635-690` | Cerrado con D-3; cubierto por T-4 y T-5 |
| C-4 | MQTT y debounce dependen de G-OPS y G-HW-OEM. | `critico-consolidado.md` (`:33-34`, `:186`) | Fuera de E5 |
| C-5 | Duplicidad de IDs en catálogo (D-4, D-5). | `catalogo-modulos.md` | Resolver antes de cerrar IDs de backlog |

---

## 12. Preguntas abiertas

| ID | Pregunta | Dueño | Plazo |
|----|----------|-------|-------|
| Q-1 | ¿Plazo de retención de fotos y notas de evidencia de mantenimiento? `[PENDENTE-ASESOR]` (Ley 1581, `debate-legal.md:69`). | Asesor legal | Antes de E5 |
| Q-2 | ¿Base legal y retención de datos de colaboradores y vendors en `work_task` y `work_task_event`? `[PENDENTE-ASESOR]` (`modulo-personal-colaboradores.md:130`). | Asesor legal + DP | Antes de E5 |
| Q-3 | ¿Plazos y textos de respuesta a PQRS de mantenimiento? `[PENDENTE-ASESOR]` (`matriz-pqrs…md:50`, G-LEGAL-PQRS). | Asesor legal | Antes de E1/E5 |
| Q-4 | ¿Límite de página para listados y tamaño máximo de foto? | CTO | Antes de E5 |
| Q-5 | ¿Staff opera sin conexión en App Campo? Ver [modulo-apps-moviles-nativas.md](../../product/modulo-apps-moviles-nativas.md). | CTO + CPO | Antes de E5 |
| Q-6 | ¿Autenticación por PIN de staff (UX-D6, `catalogo-modulos.md:131`) cumple el modelo de sesión de ADR-001? | CTO + CPO | Antes de E5. CPO: PIN só como step-up sobre sessão ADR-001 ([DC-6](../../archive/2026-12/programa/decisoes-cpo-2026-12-09.md)); CTO valida |

---

## 13. Riesgos

| ID | Riesgo | Mitigación |
|----|--------|------------|
| R-1 | Divergencia de estados entre código, kanban y debate-cpo (D-1). | Decidir D-1 antes de migrar tabla. |
| R-2 | PATCH sin máquina de estados permite saltos inválidos (RN-6). | Mitigado: validación de transición (`work-order-policy.ts`) y test T-6. Matriz pendiente de revisión CEO. |
| R-3 | PQRS → M11 sin tarea deja la queja sin seguimiento operativo (D-3). | Mitigado: `POST /v1/pqrs/:id/work-task` y test T-4. Mitigado: creación automática al enrutar a M11 (RN-12; T-10); el POST manual cubre a casos sin tarea automática (creados sin escopo o previos al #347). |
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

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (RN-5/T-8): leitura/escrita de tarefa de outro `coproperty_id` retorna vazio/404 sem vazar estado; regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em `work_task`/`work_task_event`/`work_order`.
- [ ] Cross-role 403 (RN-2/RN-3/T-9): `porteria`/`accountant`/residente não fazem `PATCH` (403 `forbidden_role`); `staff` só muda tarefa asignada a si, tarefa alheia → 404.
- [ ] US-1/US-2/RN-1/T-1,T-2: listar tarefas do conjunto e mudar estado só com enum válido (`todo|in_progress|in_review|done|blocked`); status inválido → 400 `invalid_status`, id inexistente → 404.
- [ ] RN-6/T-6: transição fora da matriz `TRANSITIONS` → 409 `invalid_transition` sem mudar linha nem histórico.
- [ ] US-3/RN-4/RN-10/T-3,T-4,T-5: PQRS de manutenção roteia a M11 e gera no máximo uma tarefa automáticamente al enrutar a M11 con escopo, o por `POST` manual (201 `created:true`; repetição/concorrência 200 `created:false`, sem duplicar).
- [ ] US-5: toda mudança de estado/asignado grava `work_task_event` append-only com ator e instante; rejeição não escreve histórico.
- [ ] US-4: OT planejada aceita ativo/proveedor/contrato opcionais sem `title` → 400 (T-7); custo/pago de proveedor fica fora de M11 (M24/M16) e nunca é pago a terceiro no app (D20).
- [ ] D19: QR do ativo é a mesma placa do check-point (NFC também vale), lida só pelo app da plataforma — inclusive offline — abrindo o checklist de manutenção do ativo, sem código paralelo nem app externo de leitura.
- [ ] D21: residente acompanha o defeito pelo SAC/PQRS de origem (saída registrada, voz transcrita), sem canal paralelo com o técnico; emergência segue RN-8 sem prometer prazo legal de PQRS (RN-9).
- [ ] Seed demo es-CO: tarefas «Revisión de ascensor Torre A», «Filtración en sótano» e OT preventiva de motobomba com QR de ativo, staff asignado e histórico de estados em conjunto fictício de Bogotá; docs atualizados no mesmo PR (esta spec, contratos/API e runbook afetados), sem divergência spec×código.

## 15. Backlog

Formato `<ID>-<n>`. Épica E5 según [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) (`:103`). Dependencia de gate indicada.

| ID | Ítem | Épica | Dependencia de gate |
|----|------|-------|---------------------|
| M11-1 | Test PATCH status inválido → 400 (T-1) | E5 | G-TENANT. Hecho: `work-task-lifecycle.test.ts` |
| M11-2 | Test PATCH 404 (T-2) | E5 | G-TENANT. Hecho: `work-task-lifecycle.test.ts` (con base de datos) |
| M11-3 | Decidir D-1 y D-2 (modelo de estados y entidades) | E5 | Decisión CEO. D-2 aceita; D-1 resolvido, matriz (5.4) pendiente CEO |
| M11-4 | Migración `work_task` y `work_task_event` con RLS (sección 5). Hecho en 0105 para histórico y PQRS | E5 | G-TENANT |
| M11-5 | Decidir D-3 y crear tarea desde PQRS (RN-10, T-4, T-5). Hecho: `POST /v1/pqrs/:id/work-task` | E5 | G-LEGAL-PQRS (plazos) |
| M11-6 | `POST /v1/work-orders` con validación de transición (T-6, T-7). Pendiente; T-6 ya cubre tareas | E5 | D-1, D-2 |
| M11-7 | Test de fuga cross-tenant para M11 (T-8). Hecho para tareas: `work-task-lifecycle.test.ts`, `work-task-persistence.test.ts` | E5 | G-TENANT |
| M11-8 | RBAC de vendor y colaborador (T-9 y D-8). Hecho para staff y roles de tablero; vendor pendiente | E5 | D-8 + G-TENANT |
| M11-9 | Eventos `workforce.task.*` vía outbox (sección 7) | E5 | ADR-020 |
| M11-10 | Origen MQTT con debounce 15 min (RN-7) | E2 (fuera de E5) | G-OPS, G-HW-OEM |
