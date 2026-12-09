# M11 Mantenimiento (tablero de tareas y órdenes de trabajo): spec técnica
Status: `fixture` (rotas HTTP reais com persistência em memória; sem tabela de work orders)

Gates:
- G-TENANT: abierto; bloqueia GA E1–E6 e a linha E5 `M11` (`docs/programa/critico-consolidado.md:80`, `:153`).
- G-OPS: en progreso; R48 (`critico-consolidado.md:186`) pede slice E2 dev para M7/M11/M21 e marca "NO-GO GA calendário nativo/MQTT OT". Bloqueia GA de MQTT→OT.
- G-HW-OEM: abierto/en progreso; a origem MQTT de OT depende de hardware (`critico-consolidado.md:89`, R48). Bloqueia GA de OT originada em MQTT.
- UX-D6: referência de UX citada no catálogo (`catalogo-modulos.md`, linha M11); não consta como gate em `critico-consolidado.md`.

Fontes:
- [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md): cobre M11 (OT em l.330-361; límite em l.13-17; modelo borrador em l.186-236). É o documento de pessoal inteiro (448 linhas) com blocos repetidos (ex.: l.247/248, 276/277, 332/334, 356/358).
- [submodulo-enrutamiento-novedades-m5-m21-m11.md](../../product/submodulo-enrutamiento-novedades-m5-m21-m11.md) (roteamento PQRS→M11, citado em `critico-consolidado.md:186`).
- [catalogo-modulos.md](../../programa/catalogo-modulos.md) Tabla maestra, M11: P2 (slice demo), E5, UX-D6, App Campo nativa e PWA Campo.

## Escopo
Entra: listar tareas do staff, atualizar status de tarefa, e roteamento de PQRS para M11 quando o assunto sugere OT.

Não entra nesta fase:
- Criação de OT via API (não há `POST`).
- Entidade `WorkOrder`, `asset_id`, `vendor_id`, `contract_id`, `waiting_parts`, `closed`, `cancelled` (previstos no doc).
- Integração com MQTT ou hardware.
- App Campo nativa e PWA Campo (catálogo: E5).

Público: staff de mantenimiento y administración (roles `STAFF`, `ADMIN_PH`).
Shell: tela admin `/admin/tareas` (`apps/web/src/App.tsx:70`). Shell DB do catálogo: não atribuído.

## Atores e permissões
- `GET /v1/workforce/tasks` (`handleListTasks`, `apps/api/src/modules/operations/handlers.ts:216-228`): `ADMIN_PH`, `STAFF`, `PORTERIA`.
- `PATCH /v1/workforce/tasks/:id` (`handlePatchTask`, `handlers.ts:230-278`): `ADMIN_PH` ou `STAFF`.
- RBAC planejado: OT por proveedor e por colaborador (`modulo-personal-colaboradores.md`). Não implementado.

## Capacidades (lista numerada, cada uma testável)
1. `GET /v1/workforce/tasks` retorna `{ items: WorkTask[] }` validado por `workTasksListSchema` (`packages/contracts/src/workforce.ts:20`).
2. Cada tarefa tem `id`, `copropertyId`, `title`, `status`, `priority`, `source_type`, `source_id`, `due_at` (`workforce.ts:3-18`).
3. `PATCH /v1/workforce/tasks/:id` com `status` fora de `todo|in_progress|in_review|done|blocked` retorna 400 `invalid_status` (`handlers.ts:230-278`).
4. `PATCH` com `id` inexistente retorna 404 `not_found`.
5. `PATCH` aceita qualquer transição de status (sem máquina de estados).
6. PQRS cujo assunto bate com as keywords de `suggestsWorkOrderFromSubject` recebe `routed_to = "M11"` (`apps/api/src/modules/operations/routing.ts:31-37`; `operations/handlers.ts:98`). Teste: `apps/api/src/modules/e2-operations-slice.test.ts:31-49`.
7. `routeForPqrsType` só retorna M5 ou M25 (`routing.ts:17-25`); M11 nunca vem desse caminho.
8. Planejado, não implementado: `POST` de OT com `status` `open|assigned|in_progress|waiting_parts|closed|cancelled`.
9. Planejado, não implementado: `asset_id`, `vendor_id`, `contract_id` e custo de OT.
10. Planejado, não implementado: bloqueio de franjas de reservas (M7) quando há OT ativa.

## Modelo de dados
- Real: sem tabela. `apps/api/src/db/schema.ts` só tem `managementCompanies`, `coproperties`, `memberships` e auth. Sem tabela `work_tasks` nem `work_orders`.
- Fixture em memória, sem tabela: tipo `WorkTask` (`apps/api/src/modules/domain/dev-fixtures.ts:70-84`) e `workTasks` (`dev-fixtures.ts:235-256`; `task-001` vem de PQRS e `task-002` é manual).
- Planejado (`modulo-personal-colaboradores.md`, l.186-236): entidade OT com `status` `open|assigned|waiting_parts|closed|cancelled`. Diverge do código.

## API e contratos
- Rotas reais (`apps/api/src/app.ts:162-167`):
  - `GET /v1/workforce/tasks` (`app.ts:162`)
  - `PATCH /v1/workforce/tasks/:id` (`app.ts:165`)
- Contrato: `packages/contracts/src/workforce.ts` (`workTaskSchema` l.3; status `todo|in_progress|in_review|done|blocked`; `priority` `routine|high|emergency`; `source_type` `manual|pqrs|mqtt|inspection|preventive_plan`).
- Planejado: `POST /v1/work-orders` (nome e schema não definidos no código).

## Integrações e eventos
- Entrada: PQRS → M11 por roteamento (`routing.ts:31-37`). Ativo na fixture.
- Entrada: MQTT → OT (`source_type: mqtt`). Previsto no contrato, sem produtor implementado. Depende de G-HW-OEM.
- Saída: M7 bloqueia franjas (planejado). M34 audit (planejado).

## Estado real no repo (evidência)
- API: `app.ts:162-167`; handlers `operations/handlers.ts:216-278`; roteamento `routing.ts:17-37`; `handlers.ts:98`.
- Fixture: `dev-fixtures.ts:70-84,235-256`.
- Web: rota `/admin/tareas` (`apps/web/src/App.tsx:70`); página `apps/web/src/pages/AdminTareasPage.tsx`; copy `apps/web/src/locales/es-CO.ts:75,87` ("Tablero de tareas (M11)").
- Testes: `e2-operations-slice.test.ts:31-49`.
- Divergências: doc prevê OT com 5 estados; código tem 5 estados diferentes (`todo|in_progress|in_review|done|blocked`); doc de M11 tem blocos duplicados.

## Critérios de aceite para desenvolvimento
1. Teste: `PATCH` com status fora da lista devuelve 400 `invalid_status`.
2. Teste: `PATCH` a id inexistente devuelve 404 `not_found`.
3. Teste: PQRS con asunto que dispara `suggestsWorkOrderFromSubject` crea tarea con `routed_to = "M11"`.
4. Teste (nuevo, con OT real): transición `closed → open` devuelve 409 (máquina de estados).
5. Teste (nuevo): `POST` de OT sin `asset_id` ou `title` devuelve 400.
6. Teste (nuevo): OT en `waiting_parts` mantém `vendor_id` e `contract_id` nulos hasta asignación.
7. Nenhum teste aceita status fora do enum como válido.

## Riscos e dependências
1. Divergência de estados entre doc (`open/assigned/waiting_parts/closed/cancelled`) e código (`todo/in_progress/in_review/done/blocked`). Decidir o modelo antes de criar tabela.
2. `PATCH` sem máquina de estados: qualquer transição é aceita.
3. Doc de M11 está embutido em `modulo-personal-colaboradores.md` com blocos duplicados; tomar esse texto como fonte exige reconciliação.
4. Dependência de G-TENANT (RLS) e de M24 para `vendor_id`/`contract_id`.
5. Dependência de G-HW-OEM para OT originada por MQTT.

## Fuera de escopo nesta fase
- App Campo nativa e PWA Campo (E5), calendário nativo e OT por MQTT (NO-GO GA, `critico-consolidado.md:186`), custo e compras de OT (M24).

## Backlog (IDs `<ID>-<n>`, entregable, épica E0–E6, dependencia de gate)
- M11-1: decidir modelo de estados (reconciliar doc e código) y documentarlo en `modulo-personal-colaboradores.md`. Épica E0. Sin gate.
- M11-2: tabla `work_orders` con RLS y máquina de estados. Épica E2. Depende de G-TENANT.
- M11-3: `POST /v1/work-orders` con `asset_id`, `source_type`, `priority`. Épica E2. Depende de M11-2.
- M11-4: asignación a proveedor (`vendor_id`) y contrato (`contract_id`). Épica E5. Depende de M24.
- M11-5: origem MQTT → OT. Épica E6. Depende de G-HW-OEM y G-OPS.
- M11-6: App Campo y PWA Campo. Épica E5. Depende de M11-2 y UX-D6.
