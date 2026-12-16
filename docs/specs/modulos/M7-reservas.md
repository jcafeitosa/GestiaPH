---
modulo: M7
estado: parcial
completude: 65
dono: SD
prioridade: P1
---

# M7 Reservas de zonas comunes: spec técnica

> **Estado auditado (2026-12-12):** `parcial` · 65% · P1 · dono SD — [índice único de módulos](../../modulos/README.md). Ciclo de reserva completo com EXCLUDE e eventos; sem CRUD de áreas, blackouts, cobro ou check-in. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

> Resoluções jurídicas **provisórias** (não é parecer): `docs/programa/resolucoes-juridicas-provisorias-2026-12-10.md` (PA-xx por tema). Revisão do asesor pendente.

Status de evidência: `parcial`. Áreas comuns e reservas persistidas em Postgres, com checagem de capacidade e sobreposição sob lock (migration `apps/api/db/migrations/0013_operations_tenant_tables.sql`, tabela `common_area` e `reservation` com RLS por `coproperty_id`; acesso via `apps/api/src/modules/operations/store.ts` em transação de tenant; isolamento coberto por `apps/api/src/modules/operations/tenant-isolation.test.ts`, verificado em Postgres limpo em 2026-12-09: 286 pass, 0 fail). Seed de desenvolvimento em `seedOperationsFixtures`. Sem as regras de negócio da spec: ver seções 4 e 9.
Status de preparação: `bloqueado` (gates G-TENANT, G-HW-OEM, G-OPS abertos; decisões pendentes CEO: D-1 (com CFO), D-2, D-3, D-4, D-5, D-8; `aceita`: D-6, D-7).

Jurisdição aplicável: `CO` (`country_code` = `CO`). Expansão prevista: América Latina exceto Brasil (fora do sistema, D-O1); ver README, seção «Jurisdição (multi-país)».

Fontes:
- [Reservas de zonas comunes (canônico)](../../product/modulo-reservas-zonas-comunes.md), `module_id: M7`, `status: accepted`.
- [Reservas (duplicata PWA)](../../product/modulo-reservas.md), sem front matter; diz "Completo (2026-12-08)". Divergente do código (ver D-5).
- [Catálogo de módulos](../../archive/2026-12/programa/catalogo-modulos.md) (M7 aparece em duas linhas com o mesmo ID; ver Conflitos de fonte).
- [Pagos de residentes](../../product/modulo-pagos-residente.md) (reservas como cobro opcional; rótulo de prioridade da fonte, ver D-1).

## 1. Escopo

Entra hoje (fixture): listar zonas comunes, listar reservas, criar reserva com validação de aforo e de solapamento.

Entra no planejado (não implementado):
- Estados `pending`, `confirmed`, `rejected`, `cancelled`, `completed`; aprovação manual por zona.
- Cancelación por titular ou administración.
- Reserva em nome de residente com motivo e auditoría (COO).
- Blackout e bloqueio de franjas por OT ativa de M11.
- Notificações via M6 (confirmação, recordatorio, cancelación masiva).
- Regras de anticipación, límite de reservas activas e duración máxima por zona (valores em D-2 e D-4).

Não entra (módulo dono; itens fora do sistema estão em §14):
- Cobro de depósito ou multa: decisão D-1; cargo em M8 e cobro em M9; depende de G-PAY e G-FISC.
- Penalidades por no-show: M25; [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] (Q-4).

## 2. Bloqueios

| Gate | Estado | Efeito em M7 | Evidência |
| --- | --- | --- | --- |
| G-TENANT | `en progreso` | Bloqueia GA E1–E6. `common_area` e `reservation` têm RLS por `coproperty_id` (migration `0013_operations_tenant_tables.sql`, `schema.ts:563`, `:579`; prova em `operations/tenant-isolation.test.ts`); falta `unit_id` como FK a unidades (M1). | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L25, L80 |
| G-HW-OEM | en progreso | Catálogo põe M7 em E2 junto com M12 (MQTT/OEM). Veredicto: NO-GO GA hardware. Reservas não dependem de hardware; o vínculo é de agrupamento de épica (ver C-n Crítico). | `critico-consolidado.md` L115, L150; [debate-critic.md](../../archive/2026-12/programa/debates/debate-critic.md) L326 |
| G-OPS | en progreso | R48: "Reservas/taskboard/seguridad só doc"; pede slice E2 dev para M7/M11/M21. | `critico-consolidado.md` L186 (R48) |
| G-PAY | en progreso | Só se o cobro de reserva entrar (D-1). | `critico-consolidado.md` L32 |
| G-FISC | en progreso | Recibo de cobro de reserva ≠ factura electrónica. Só se D-1 aprovar cobro. | `critico-consolidado.md` L31 |
| G-LEGAL-MKT | en progreso | Copy de reservas em marketing sem aprovação. | `critico-consolidado.md` L27 |
| G-COMMS-PLATFORM | propuesto | Recordatorios e cancelaciones por M6 exigem envelope de evento (ADR-020). | `critico-consolidado.md` L75; [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) |
| G-LEGAL-COMMS-HORARIO | abierto | Horario de avisos a residentes (recordatorios). | `critico-consolidado.md` L77 |

## 3. Atores, permissões e matriz de partes

Matriz derivada de `apps/api/src/modules/operations/handlers.ts`. Coluna "Estado" indica se existe no código ou é planejada.

| Ação | ADMIN_PH | RESIDENTE | COPROPIETARIO | PORTERIA | STAFF | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| Listar zonas comunes | ✔ | ✔ | ✔ | ✔ | ✔ | fixture (handlers.ts L110–128) |
| Listar reservas | ✔ | ✔ | ✔ | ✔ | ✖ | fixture (handlers.ts L130–147) |
| Criar reserva própria unidad | ✔ | ✔ | ✔ | ✖ | ✖ | fixture (handlers.ts L149–214) |
| Criar reserva para unidad ajena | ✔ | ✖ hoje ✔ (lacuna) | ✖ hoje ✔ (lacuna) | ✖ | ✖ | planejado; hoje aceita qualquer `unit_id` |
| Aprovar ou rechazar | ✔ | ✖ | ✖ | ✖ | ✖ | planejado |
| Cancelar própria reserva | ✔ | ✔ | ✔ | ✖ | ✖ | planejado |
| Reserva em nome de residente (com motivo) | ✔ | ✖ | ✖ | ✖ | ✖ | implementado: motivo obrigatório e persistido em `reservation.motivo`; o evento leva só `hasMotivo` |
| Blackout e RuleSet por zona | ✔ | ✖ | ✖ | ✖ | ✖ | blackout implementado (admin/director); RuleSet planejado |

Papéis mencionados no código: `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `PORTERIA`, `STAFF` (enum em `apps/api/src/auth/roles.ts` L6–20). Nota: `copropietario` não residente não deve pagar nem reservar como residente (CPO, [debate-cpo.md](../../archive/2026-12/programa/debates/debate-cpo.md) L56–57).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | usar a zona comum sem conflito | reservar/cancelar a própria, ver disponibilidade | aforo, horário e cuidado da zona | zonas e reservas | reserva própria | depósito/multa como cargo do condomínio (M8/D-1), pago no app (D20) | PQRS/SAC por rejeição/multa |
| Copropietario não residente | direito sobre bem comum | listar zonas/reservas | não reservar/pagar como residente (nota CPO) | zonas e reservas | — | — | via consejo/SAC |
| Admin_ph | agenda sem solapamento | aprovar/rejeitar, blackout, RuleSet, reservar em nome com motivo | motivo em exceção, regra igual para todos | tudo do conjunto | aprovação e regras da zona | — | — |
| Portería | controlar uso no dia | listar zonas/reservas | não criar reserva | reservas do dia | admitir conforme reserva | — | via admin_ph |
| Staff | preparar a zona | listar zonas | — | zonas | — | — | via admin_ph |
| Consejo | regra de uso do bem comum | leitura de ocupação | aprovar RuleSet com admin_ph | ocupação agregada | política de zonas | — | apontar favoritismo |
| Convidado do residente | usar a zona com o anfitrião | acesso vinculado à reserva | cumprir regra da zona | — | — | — (terceiro nunca paga pelo app, D20) | via residente |
| Plataforma (GestiaPH) | validação de aforo/solapamento | — | fechar lacuna de reserva para unidade ajena | métricas de ocupação | — | custo da operação | — |

## 4. Histórias e regras de negócio

| ID | História | Regra | Fonte e estado |
| --- | --- | --- | --- |
| US-1 | Como residente, quero ver as zonas da minha copropiedade. | RN-1: lista restrita ao `coproperty_id` do header `X-Coproperty-Id`. | Fixture: `dev-fixtures.ts` L398–400 (`scope`). |
| US-2 | Como residente, quero reservar uma zona livre para meu horário. | RN-2: sem solapamento com reservas `pending` ou `confirmed` da mesma zona. RN-3: `guest_count` ≤ `max_occupancy`. RN-4: zona `auto` → `confirmed`; `manual` → `pending`. | Fixture: `dev-fixtures.ts` L389–395 (`rangesOverlap`), L414–441 (`createReservation`). Risco de aprovação automática: [debate-coo.md](../../archive/2026-12/programa/debates/debate-coo.md) L78. |
| US-3 | Como administrador, quero aprovar ou rechazar reservas pendentes. | RN-4b: só `ADMIN_PH` transita `pending` → `confirmed` ou `rejected`. | Planejado. Fonte: [modulo-reservas-zonas-comunes.md](../../product/modulo-reservas-zonas-comunes.md) (cola admin). |
| US-4 | Como titular, quero cancelar minha reserva. | RN-5: cancelación libera o horário. RN-5b: política de prazo de cancelación em Q-7. | Planejado. Fixture ignora `cancelled` no solapamento (`dev-fixtures.ts` L389–395 via `createReservation`). |
| US-5 | Como administrador, quero reservar em nome de um residente com motivo registrado. | RN-6: gravar `created_by_user_id`, motivo em es-CO e notificar o titular. | Implementado: motivo obrigatório na rota, persistido em `reservation.motivo` (migration 0130) e auditado no evento `reservation.booking.created.v1`; o titular é notificado pelo consumidor M6. Fonte: [modulo-reservas-zonas-comunes.md](../../product/modulo-reservas-zonas-comunes.md) (reserva en nombre); [debate-coo.md](../../archive/2026-12/programa/debates/debate-coo.md) L86. |
| US-6 | Como administrador, quero bloquear franjas (manutenção, OT ativa). | RN-7: blackout impede criação e confirmação no intervalo. | Blackout admin implementado: `reservation_blackout` (migration 0130), rotas `GET/POST /v1/common-areas/:id/blackouts` e `DELETE .../:blackoutId`, checagem em `createReservation` e `transitionReservation`. O feed de OT ativa de M11 está ligado (#867, migration 0141): uma tarea con ventana de área (triplo atómico `area_id`/`starts_at`/`ends_at` en `work_task`) escribe su fila `source='work_order'` en `reservation_blackout` al crearse/activarse y la borra al concluirse (`done`); sin ventana, la OT no bloquea reservas. |
| US-7 | Como residente, quero receber confirmação e recordatorio. | RN-8: notificação de confirmação e recordatorio via M6. Horário de envio em Q-9. | Implementado: eventos `reservation.booking.confirmed.v1` e `reservation.booking.reminder_due.v1`; `POST /v1/reservations/reminders` é o ponto de entrada por tenant do agendador (o host do agendador é externo). [M6-comunicaciones.md](./M6-comunicaciones.md); ADR-020. |

Regras de parâmetro (não jurídicas; valores sem fonte legal, parametrizáveis por zona):

| Regra | Valor de referência | Fonte | Estado |
| --- | --- | --- | --- |
| RN-9 Anticipación | 24 h a 90 dias | Canônico (default COO) | Parametrizável; sem validação legal. |
| RN-10 Reservas activas por unidad | 2 | Canônico, marcado "sugerido" | pendente CEO (D-2). |
| RN-11 Duração máxima BBQ/salón | 4 h | Só na duplicata [modulo-reservas.md](../../product/modulo-reservas.md) L23 ("Por zona") | pendente CEO (D-4). |
| RN-12 Penalidade por no-show | Não definida | [modulo-convivencia-sanciones.md](../../product/modulo-convivencia-sanciones.md) L39: multa a cargo de M8 "si acta lo autoriza" | [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] (Q-4). |
| RN-13 Depósito ou multa de reserva | Não definido | [modulo-pagos-residente.md](../../product/modulo-pagos-residente.md) L15: rótulo de prioridade "opcional fase 2" (conflito com `modulo-reservas.md` L24) | pendente CEO + CFO (D-1). |

## 5. Modelo de dados

Parcial. Existem `common_area`, `reservation` (com `motivo`, migration 0130) e `reservation_blackout` (migration 0130), com RLS FORCE, `CHECK` de intervalo (`starts_at < ends_at`), FK compostas e `id` gerado (zonas/reservas pela migration `0013_operations_tenant_tables.sql`, blackout pela 0130). As demais entidades desta seção são planejadas. Não há tabela de unidades (`memberships` não tem `unit_id`; ver [M1-directorio.md](./M1-directorio.md)).

| Tabela | Colunas principais | Tenant | Restrições |
| --- | --- | --- | --- |
| `common_areas` | `id uuid`, `coproperty_id uuid`, `country_code char(2)`, `name`, `max_occupancy int > 0`, `approval_mode enum(auto, manual)`, `status`. | `coproperty_id` obrigatório | RLS FORCE ([ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md)); implementada como `common_area` com `id text`. |
| `reservations` | `id uuid`, `coproperty_id uuid`, `country_code char(2)`, `area_id FK`, `unit_id FK` (hoje texto livre: `dev-fixtures.ts` L227, valor `"1204"`), `created_by_user_id`, `guest_count int ≥ 0`, `starts_at timestamptz`, `ends_at timestamptz`, `status enum(pending, confirmed, rejected, cancelled, completed)`, `motivo text` nulo (só reserva em nome, 1..500), `motivo_purged_at` (0143; carimbo da anonimização por retenção), `created_at`. | `coproperty_id` obrigatório | `CHECK (ends_at > starts_at)`; `EXCLUDE USING gist (coproperty_id WITH =, area_id WITH =, tstzrange(starts_at, ends_at) WITH &&) WHERE (status IN ('pending','confirmed'))` (migration 0055). `motivo` implementado na 0130; retenção de 12 meses desde `ends_at` com purga anonimizante na 0143 (#868, seção 8). |
| `blackouts` | `id`, `coproperty_id`, `country_code char(2)`, `area_id`, `starts_at`, `ends_at`, `reason`, `source` (admin ou M11) | `coproperty_id` obrigatório | Implementada como `reservation_blackout` (0130): `CHECK (ends_at > starts_at)`, FK composta para `common_area`, RLS FORCE com policy `TO gestiaph_app`. |
| `reservation_rules` | `area_id`, `country_code char(2)`, `min_lead_hours`, `max_lead_days`, `max_active_per_unit`, `max_duration_hours` | `coproperty_id` obrigatório | Valores em D-2 e D-4. Sem default de país: `country_code` vem da copropiedad. |

Observação: o código compara ISO como texto (`dev-fixtures.ts` L389–395: `aStart < bEnd && bStart < aEnd`). Ao migrar, usar `timestamptz`; comparação de texto com offsets distintos (`Z` e `-05:00`) dá resultado errado (T-13).

`country_code` (ISO 3166-1 alpha-2) está em todas as tabelas acima porque cada uma carrega regra ou valor de jurisdição (fuso de exibição, duração, anticipación, limite de reservas, penalidad via M25). A regra vem da linha de dados do país; o código proposto não contém constante de país nem `if (country === 'CO')`.

## 6. API e contratos

Existente (fixture, `apps/api/src/app.ts` L153–160):

| Método e rota | Sucesso | Erros | Handler |
| --- | --- | --- | --- |
| `GET /v1/common-areas` | 200 `{ items: CommonArea[] }` | 400 `missing_coproperty_id`, 401 `unauthenticated`, 403 `forbidden_role` | `handlers.ts` L110–128 |
| `GET /v1/reservations` | 200 `{ items: Reservation[] }` | 400, 401, 403 | `handlers.ts` L130–147 |
| `POST /v1/reservations` | 201 `{ reservation }` | 400 `invalid_json`; 400 `invalid_payload` ("Faltan campos de reserva."); 403 `forbidden_role`; 409 `overlap` ("Este horario ya no está disponible."); 409 `capacity` ("El número de invitados supera el aforo de la zona."); 409 `unknown_area` ("Zona común no encontrada."); 409 `blackout` ("Este horario está bloqueado por mantenimiento o por una orden de trabajo vigente.") | `handlers.ts` |
| `GET /v1/common-areas/:id/blackouts` | 200 `{ items: ReservationBlackout[] }` | 403 `forbidden_role` | `handlers.ts` |
| `POST /v1/common-areas/:id/blackouts` | 201 `{ blackout }` | 400 `invalid_range`/`invalid_reason`; 404 `unknown_area`; 409 `blackout_overlap`; 403 | `handlers.ts` |
| `DELETE /v1/common-areas/:id/blackouts/:blackoutId` | 200 `{ removed: true }` | 404 `not_found`; 403 | `handlers.ts` |
| `POST /v1/reservations/reminders` | 200 `{ emitted, reservationIds }` | 403 | `handlers.ts` (ponto de entrada por tenant do agendador RN-8) |

Formato de erro atual: `{ error: <code>, message: <texto es-CO> }` (`apps/api/src/tenant/errors.ts` L32–40). Diverge do envelope `{ error: { code, message_es_co } }` esperado pelo padrão de specs; ver Conflitos de fonte.

Contratos: `packages/contracts/src/reservations.ts` L3–26 (`commonAreaSchema`, `reservationSchema`, `commonAreasListSchema`, `reservationsListSchema`). `status` aceita `rejected` e `cancelled`, mas não há rota de transição.

Planejado (não existe):

| Método e rota | Uso | Erros planejados |
| --- | --- | --- |
| `PATCH /v1/reservations/:id` | Aprovar, rechazar, cancelar (transições de estado) | 409 `invalid_transition`; 403 `forbidden_role` |
| `POST /v1/reservations` (com cobro, D-1) | Criar reserva com cargo | Exige `Idempotency-Key`; 409 `idempotency_conflict` |

`Idempotency-Key` só se aplica se D-1 aprovar cobro. Hoje o `POST` não o exige.

## 7. Integrações e eventos

Hoje: as mudanças de reserva emitem eventos de domínio no stream `reservation:<id>`: `reservation.booking.created.v1` (com `onBehalf` e `hasMotivo`; o texto do motivo fica só em `reservation.motivo`, nunca no event store — após a purga por retenção de 0143 o texto some da tabela e o `hasMotivo` permanece apenas como flag histórico), `confirmed.v1`, `cancelled.v1` e `reminder_due.v1` (`store.ts`, ADR-024). O blackout ainda não emite evento (a criação é auditada pela rota e pela tabela).

Planejado (após commit, via outbox, [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md)):

| Evento | Consumidor |
| --- | --- |
| `ReservationRequested`, `ReservationConfirmed`, `ReservationRejected`, `ReservationCancelled`, `ReservationCompleted` | M6 (avisos), M34 (auditoría) |
| `BlackoutCreated` | M11 (franja bloqueada), portería |
| `ReservationChargeRequested` (só com D-1) | M8 cartera, M9 pagos |

Integrações:
- M6: recordatorio e cancelación masiva com confirmação do administrador ([modulo-comunicaciones-conjunto.md](../../product/modulo-comunicaciones-conjunto.md) L50).
- M8/M9: depósito ou multa só após D-1, com `Idempotency-Key`.
- M11: bloqueio de franjas por OT ativa ([M11-mantenimiento.md](./M11-mantenimiento.md) L42).
- M25: no-show ([modulo-convivencia-sanciones.md](../../product/modulo-convivencia-sanciones.md) L39).
- M34: auditoría de criação, aprovação, cancelación e reserva em nome ([M34-compliance.md](./M34-compliance.md)).

## 8. Requisitos não funcionais

- Tenant: toda leitura e escrita com `coproperty_id` obrigatório, vindo do header validado (DP: não confiar no body, [debate-dp.md](../../archive/2026-12/programa/debates/debate-dp.md) L41). Hoje o `unit_id` vem do body sem validação (lacuna).
- Concorrência: `createReservation` (`store.ts:256`) toma lock de linha (`FOR NO KEY UPDATE`) na linha de `coproperties` do tenant antes de checar sobreposição e aforo, então dois pedidos concorrentes do mesmo tenant (mesma zona ou mesma unidade) não passam juntos (a granularidade é o tenant, não a zona: `common_area` não é atualizável pelo app; antes era `pg_advisory_xact_lock`, trocado na #286 porque a chave advisory é legível e travável por qualquer tenant). A constraint `EXCLUDE reservation_no_overlap` (0088) é a rede de segurança; o `id` vem de sequence (`reservation_id_seq`).
- Fuso e formato: armazenar `timestamptz` em UTC; apresentar no fuso do `country_code` da copropiedad (`CO` → `America/Bogota`); mensagens no locale do país (`CO` → es-CO).
- Auditoría: toda mutação grava ator, ação e motivo quando houver reserva em nome (M34).
- Privacidade: `guest_count`, `unit_id` e `motivo` são dados pessoais. Base legal do `motivo` (Q-5, #868): Ley 1581 art. 4 b (finalidade informada — auditoria do ato em nome e resolução de disputas sobre a reserva) e 4 c (minimização — teto de 500 caracteres, só em reserva em nome, nunca no event store nem no aviso ao titular), Decreto 1377 art. 11 (temporalidade); a copropiedad é a responsável e a GestiaPH a encarregada (política de privacidade §1). [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] — o parecer do asesor segue pendente e o prazo abaixo é escolha de produto, não prazo legal: o texto do `motivo` é guardado por **12 meses contados do fim da reserva (`ends_at`)** e depois anonimizado pela função `reservation_motivo_purge_expired` (migration 0143): `motivo` vira `NULL` com carimbo `motivo_purged_at`, e a linha da reserva permanece como histórico sem texto livre. O evento `created.v1` nunca carregou o texto — só a flag `hasMotivo`, que permanece como registro histórico de que houve motivo. Pedido de supresão do titular (Ley 1581 arts. 8 e e 15, via reclamo registrado): a mesma função, chamada com a `unit_id` do titular, anonimiza as reservas já encerradas da unidade antes do prazo. O aviso ao titular da reserva em nome (Q-6) é genérico e não carrega o texto: nenhum dado do motivo transita por notificação.
- Desempenho: listas paginadas no planejado. Nenhum SLA numérico de latência existe; KPIs COO ficam em G-OPS.

- Jurisdição: aplicável `CO`. Específico da Colômbia (não reaproveitar sem asesor do país): Ley 675 de 2001 (reglamento PH; penalidades e reservas, [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]); Ley 1581 de 2012 (Habeas Data; retenção de `motivo` e `guest_count`, [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]); Ley 2300 (horário de avisos via M6, G-LEGAL-COMMS-HORARIO); COP e NIT, DIAN e factura electrónica, Wompi COP (só se D-1 aprovar cobro; G-PAY, G-FISC); `America/Bogota`; locale es-CO.
- Reaproveitável em outro país sem mudança de código (só dados por jurisdição): modelo de tenant (`coproperty_id`), estados e transições, EXCLUDE de solapamento, `reservation_rules` (anticipación, limite, duração), blackouts, eventos via outbox, matriz de permissões e testes T-1 a T-14.
- Trocar por país: moeda, documento fiscal, autoridade de proteção de dados, horário de aviso, idioma, fuso e regras de penalidad. Cada país novo exige ADR própria e revisão de gates legais; residência de dados e transferência internacional ficam `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` por país.

## 9. Estado real no repo (evidência)

- Rotas: `apps/api/src/app.ts` L153–160.
- Handlers: `apps/api/src/modules/operations/handlers.ts` L110–214.
- Persistência: `apps/api/src/modules/operations/store.ts` — `listCommonAreas` `:240`, `listReservations` `:246`, `createReservation` `:256`; tabelas `schema.ts:563` e `:579`; semente de desenvolvimento (zonas e `res-001`, unit `"1204"`) em `seedOperationsFixtures` (`:381`).
- Contratos: `packages/contracts/src/reservations.ts` L3–26.
- Web: `apps/web/src/api/operations.ts` L24–37; rota `/admin/reservas` em `apps/web/src/App.tsx` L69; `apps/web/src/pages/AdminReservasPage.tsx` L19–22 (demo com `area-salon`, `unit_id: "admin-demo"`, data fixa `2026-01-10`); textos `apps/web/src/locales/es-CO.ts` L81–85. Não há tela de reserva para residente.
- Testes: `apps/api/src/modules/e2-operations-slice.test.ts` L51–72 cobre só o 409 `overlap` (usa `DEV_USER_ZETA`, unit `"1501"`, 19:00–21:00 sobre `res-001`).
- Correção ao texto anterior deste arquivo: `apps/api/src/modules/p0-p1-routes.test.ts` **não** cobre reservas (grep sem resultados). Não há teste para `capacity`, `unknown_area`, `approval_mode` nem para residente com unidad alheia.
- Lacunas confirmadas no handler: (a) `unit_id` não vinculado ao caller, qualquer RESIDENTE pode reservar por qualquer unit (L149–214); (b) `ends_at > starts_at` não validado; (c) `guest_count` aceita negativo ou zero (só checa `undefined`); (d) `starts_at`/`ends_at` não validados como ISO.
- Migrações: migration `0013_operations_tenant_tables.sql` (`common_area`, `reservation`, sequence `reservation_id_seq`).

## 10. Testes

Todos os T-n abaixo são planejados, salvo indicação. Cada um deve falhar com um defeito plausível.

| ID | Mapeia | Cenário | Defeito que pega |
| --- | --- | --- | --- |
| T-1 | US-1, RN-1 | `GET /v1/common-areas` com header de outra copropiedad | Vazamento entre copropiedades |
| T-2 | US-2, RN-2 | Duas reservas sobrepostas na mesma zona | Dupla reserva. Existe parcial em `e2-operations-slice.test.ts` L51–72 |
| T-3 | US-2 | `ends_at` anterior a `starts_at` | Reserva com duração negativa (hoje passa) |
| T-4 | US-2, RN-2 | Dois `POST` simultâneos para o mesmo intervalo | Mais de uma 201 (requer banco, EXCLUDE) |
| T-5 | RN-3 | `guest_count` > `max_occupancy` | Aforo ultrapassado (409 `capacity` sem teste hoje) |
| T-6 | RN-3 | `guest_count` negativo ou zero | Aceita valor inválido (hoje passa) |
| T-7 | RN-4 | Zona `manual` gera `pending`; zona `auto` gera `confirmed` | Aprovação errada |
| T-8 | RN-1, RN-6 | RESIDENTE cria reserva com `unit_id` alheio | Reserva para unidad de terceiros (hoje passa) |
| T-9 | RN-9, RN-10 | Anticipación fora de faixa; terceira reserva ativa | Regra de produto não aplicada |
| T-10 | US-3 | RESIDENTE tenta `PATCH` para `confirmed` | Auto-aprovação |
| T-11 | US-6, RN-7 | Blackout cobre o horário | Reserva dentro de franja bloqueada |
| T-12 | US-5, RN-6 | Reserva em nome de terceiro | Sem `created_by_user_id` nem motivo |
| T-13 | RN-2 | Solapamento com `starts_at` em `Z` e `-05:00` | Comparação textual falha |
| T-14 | US-4, RN-5 | Reserva `cancelled` não bloqueia o horário | Horário preso após cancelación |
| T-15 | US-5, RN-6, Q-5 (#868) | Reserva encerrada há mais de 365 dias com motivo: a purga anonimiza (`motivo` NULL, `motivo_purged_at` carimbado), a linha permanece e a segunda purga retorna 0 | Texto do motivo retido para sempre na tabela tenant |
| T-16 | RN-6, Q-5 (#868) | Purga do tenant A não toca linhas do tenant B; retenção fora de 30 dias–5 anos é recusada; `UPDATE` direto em `motivo` fora da purga é recusado pelo guard | Vazamento entre copropiedades; purga fora da janela legal; adulteração do texto auditado |
| T-17 | RN-6, Q-5 (#868) | Supresión por reclamo: purga com `unit_id` do titular anonimiza só as reservas encerradas daquela unidade antes do prazo | Direito de supresão (Ley 1581 art. 15) sem caminho operacional |

## 11. Debate e decisões

Roster completo da equipe. Cada linha cita a fonte; papel sem impacto registra o motivo.

| Papel | Posição | Fonte |
| --- | --- | --- |
| CEO | Autoridade. Não decide sozinho. Decisões D-1 a D-5 aguardam CEO; D-6 a D-8 registradas aqui. | [ceo-orquestracao.md](../../archive/2026-12/programa/ceo-orquestracao.md) |
| CTO | Bounded context `reservas`; mutações otimistas só em reservas (UX). Pede consistência local no servidor. | [debate-cto.md](../../archive/2026-12/programa/debates/debate-cto.md) L47, L148 |
| SD | Limite de consistência local na reserva; eventos pós-commit para M6/M8. | [debate-sd.md](../../archive/2026-12/programa/debates/debate-sd.md) L24 (contextos) |
| SA | M7 fora da capa A (núcleo: portería, PQRS, cartera básica, comunicaciones). | [debate-sa.md](../../archive/2026-12/programa/debates/debate-sa.md) L32 |
| DP | `coproperty_id` só do header validado; não aceitar tenant no body. Hoje `unit_id` vem do body (lacuna). | [debate-dp.md](../../archive/2026-12/programa/debates/debate-dp.md) L41 |
| CPO | M7 é P1 (demo, "si hay 2ª demo"); "pagar reserva BBQ" mezclado con cuota confunde contador. | [debate-cpo.md](../../archive/2026-12/programa/debates/debate-cpo.md) L50, L181 |
| CFO | Sem menção a M7 em [debate-cfo.md](../../archive/2026-12/programa/debates/debate-cfo.md). [INFERENCE] cobro de reserva entra como cargo de cartera, exigiria causación; posição pendente (D-1). | debate-cfo.md (sem menção) |
| COO | `max_occupancy`; reserva em nome com auditoría; auto-aprobación ignora aforo; ordem M4→M6→M7. | [debate-coo.md](../../archive/2026-12/programa/debates/debate-coo.md) L78, L86; [debate-coo-detalle-es-co.md](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) L192 |
| CMO | Reservas incluídas no app residente, sem função bloqueada; banda de preço "+reservas". | [debate-cmo.md](../../archive/2026-12/programa/debates/debate-cmo.md) L93, L160 |
| CHRO | Sem impacto: M7 não trata dados de RH nem escalas de pessoal (portería só consulta). | — |
| CCO | Sem impacto: sem menção a M7 no debate comercial; reservas não alteram canal. | debate-cco.md (sem menção) |
| CCS | Reservas entram nos dados operativos do traspaso M31 (`coproperty_id` obrigatório); P-COP "Reservas / avanzado". | [debate-ccs.md](../../archive/2026-12/programa/debates/debate-ccs.md) L225, L323 |
| CSO | Escopo M7 com M3/M4/M11; PII de reserva (unit, guest_count) exige retenção definida. | [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) L144 |
| Legal | Ley 675 referenciada; cobro, penalidad, no-show e retención → [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]. Sem parecer jurídico aqui. | [modulo-reservas-zonas-comunes.md](../../product/modulo-reservas-zonas-comunes.md) L13; [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) (sem menção a M7) |
| Crítico | E2 "NO-GO GA" por G-HW-OEM (inadequado para reservas); E3 com "Reservas" conflitando; auto-aprobación sem aforo; "reservas só doc" (R48). | [debate-critic.md](../../archive/2026-12/programa/debates/debate-critic.md) L34, L326, L359; `critico-consolidado.md` L186 |

### Decisões pendentes (D-n)

| ID | Tema | Estado | Fontes em conflito |
| --- | --- | --- | --- |
| D-1 | Cobro de depósito ou multa de reserva: entra em M8 (cargo) e com qual regra de cobro? | CEO 2026-12-10: entra na cartera como cargo; regra de cobro pendente em D-1 (dono CEO/CFO); aceita (delegada, 2026-12-10) (+ CFO/contador) | `modulo-pagos-residente.md` L15 "opcional fase 2" (rótulo de prioridade); `modulo-reservas.md` L24 "fuera MVP, solo flag manual" (rótulo de prioridade; conflito entre as fontes); `modulo-reservas-zonas-comunes.md` (M8 opcional); [M8-cartera.md](./M8-cartera.md) não contempla reserva · **Delegada 2026-12-10:** tipo de cargo próprio na cartera, desligado por padrão, sem tratamento fiscal automático ([detalhe](../../archive/2026-12/programa/decisoes-delegadas-onda1-2026-12-10.md)) |
| D-2 | Limite de 2 reservas activas por unidad | `aceita` (CEO, 2026-12-10): limite parametrizável por copropriedade | Canônico marca "sugerido"; sem fonte legal |
| D-3 | Aprovação manual por zona sensível | `aceita` (CEO, 2026-12-10): todas as zonas com aprovação automática (a checagem de aforo continua no código) | Canônico: manual para zonas sensíveis; fixture: salón manual, BBQ auto (`dev-fixtures.ts` L205–220); COO: auto ignora aforo |
| D-4 | Duração máxima 4 h BBQ/salón | `aceita` (CEO, 2026-12-10): duração máxima parametrizável por zona | Só na duplicata (`modulo-reservas.md` L23) |
| D-5 | Estado "Completo" de `modulo-reservas.md` vs fixture | `aceita` (CEO, 2026-12-10): marcar `modulo-reservas.md` como duplicata e apontar para a spec técnica (reconciliação, M7-7) | `modulo-reservas.md` L1–3 "Completo (2026-12-08)"; código fixture |
| D-6 | Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou canal brasileiro. | `aceita` (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`) | `docs/specs/modulos/README.md`, seção Jurisdição |
| D-7 | Reserva por linguagem natural (IA-06) fora do sistema. | `aceita` (dono CEO) | [modulo-ia-canales-multicanal.md](../../product/modulo-ia-canales-multicanal.md) L29 ("No") |
| D-8 | App residente nativa, marketplace e sincronização com calendários externos fora do sistema. | `aceita` (CEO, 2026-12-10): app nativo do residente, marketplace e sincronização com calendários externos entram no escopo | [INFERÊNCIA]: lista "Fora de escopo nesta fase" da versão anterior deste arquivo; sem fonte de decisão localizada · **Delegada 2026-12-10:** as três frentes entram como módulos existentes (apps móveis, M27–M30, M38); o M7 expõe API e eventos ([detalhe](../../archive/2026-12/programa/decisoes-delegadas-onda1-2026-12-10.md)) |

### Objeções (C-n)

| ID | Papel | Objeção | Tratamento |
| --- | --- | --- | --- |
| C-1 | CFO/Crítico | Cobro de reserva misturado com cuota gera confusão contable | D-1; sem cobro até decisão |
| C-2 | COO | Auto-aprovação ignora aforo físico | Regra RN-4 e T-7; D-3 |
| C-3 | CTO | Otimismo de UI pode mostrar reserva que o servidor recusa | Exibir estado do servidor; mutação otimista só com rollback |
| C-4 | Crítico | E2 vincula M7 a G-HW-OEM (hardware) sem razão técnica | Reclassificar em Q-10 com CTO e CEO |
| C-5 | CSO/Legal | Reserva em nome com motivo livre é PII | Q-5/#868: texto só na tabela tenant (nunca no evento nem no aviso), purga aos 12 meses do fim da reserva (0143); [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] |

## 12. Perguntas abertas (Q-n)

| ID | Pergunta | Dono |
| --- | --- | --- |
| Q-1 | Cobro de depósito e multa: entra em M8? Com qual regra de cobro? | CEO + CFO (contador) |
| Q-2 | Quais zonas são sensíveis (aprovação manual)? | CEO + COO |
| Q-3 | Confirmar 2 reservas activas, 24 h a 90 dias e 4 h (D-2, D-4). | CEO + COO |
| Q-4 | Penalidad por no-show: base em reglamento Ley 675 e via M25. | [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] |
| Q-5 | Retención de registros e base legal do motivo de reserva (Ley 1581). | [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] — base, finalidade, prazo de 12 meses desde `ends_at` e mecanismo de purga decididos e implementados na 0143 (#868); parecer do asesor segue pendente |
| Q-6 | Notificação ao titular em reserva feita por terceiro: é PII adicional? Resolvido no código: o aviso (`created_on_behalf`, consumidor M74) é genérico, sem texto nem detalhe da reserva, e vai aos titulares da unidade exceto quem reservou — nenhum PII do motivo transita; a resposta substantiva é a finalidade declarada na política de privacidade. | CSO + Legal |
| Q-7 | Política de cancelación (prazo e penalidad). | CEO; penalidad [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] |
| Q-8 | Reconciliação de `modulo-reservas.md` "Completo" (D-5). | CEO |
| Q-9 | Horário de recordatorios M6. | COO + Legal (G-LEGAL-COMMS-HORARIO) |
| Q-10 | Reclassificar M7 de E2 (com G-HW-OEM) para épica de software. | CTO + CEO |

## 13. Riscos e dependências

1. Dupla reserva sob concorrência: `id` não único e sem EXCLUDE (alta).
2. Residente reserva por unidad alheia: `unit_id` sem vínculo (alta).
3. Cobro de reserva entra em M8 sem decisão: confusão contable (média).
4. Auto-aprovação de zona sensível ignora aforo (média).
5. GA de M7 depende de G-TENANT, G-OPS e da classificação E2/G-HW-OEM (alta).

## 14. Fora de escopo

- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-6).
- Reserva por linguagem natural (IA-06): dono CEO. Estado: `aceita` (D-7).
- App residente nativa, marketplace e sincronização com calendários externos: dono CEO. Estado: `pendente CEO` (D-8).

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (US-1/RN-1/T-1): `GET /v1/common-areas` e reservas com header de outra copropiedad não vazam zonas nem reservas; regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em zonas/reservas/blackouts.
- [ ] Cross-role 403 (US-3/RN-4b/T-10): residente que tenta `PATCH` para `confirmed`/`rejected` recebe 403 `forbidden_role`; só `admin_ph` aprova/rejeita `pending`.
- [ ] US-2/RN-2/T-2,T-4,T-13: solapamento na mesma zona (inclusive `Z` vs `-05:00` e dois `POST` simultâneos via EXCLUDE) gera um só 201; o outro é recusado.
- [ ] RN-3/T-5,T-6 + T-3: `guest_count` > `max_occupancy`, ≤0 ou `ends_at` ≤ `starts_at` são recusados sem criar reserva.
- [ ] RN-4/T-7: zona `auto` confirma na criação; zona `manual` nasce `pending` até decisão do admin (US-3).
- [ ] US-4/RN-5/T-14: cancelar libera o horário para nova reserva; reserva `cancelled` nunca bloqueia solapamento.
- [x] US-5/RN-6/T-12 + T-8: reserva em nome de terceiro só por admin, com `created_by_user_id`, motivo em es-CO e notificação ao titular; residente com `unit_id` alheio é recusado. (Motivo persistido em `reservation.motivo` desde a 0130; o evento `created.v1` leva só `hasMotivo` — decisão CTO de não pôr texto livre no event store; retenção Q-5: texto purgado aos 12 meses do fim da reserva, migration 0143, #868.)
- [x] US-6/RN-7/T-11 + RN-9/RN-10/T-9: blackout (manutenção/OT M11) impede criar/confirmar no intervalo; antecipação e reservas ativas por unidad seguem parâmetros da zona. (`reservation_blackout` e rotas de admin na migration 0130.)
- [ ] US-7/RN-8 + D20/D21: confirmação/recordatorio via M6/M74 (WhatsApp só Baileys não oficial, D6, nunca oficial); depósito/multa de reserva, se aprovado, é cargo do condomínio em M8 — nenhum pagamento a terceiro no app; contestação via SAC.
- [ ] Seed demo es-CO: salón social, BBQ, cancha y piscina de conjunto fictício em Medellín com aforos, uma reserva `confirmed`, uma `pending`, um blackout de mantenimiento e horários em `America/Bogota`; docs atualizados no mesmo PR (esta spec, contratos/API e runbook afetados), sem divergência spec×código.

## 15. Backlog

| ID | Item | Depende de |
| --- | --- | --- |
| M7-1 | Persistência `common_areas` e `reservations` com `coproperty_id` e RLS | G-TENANT |
| M7-2 | EXCLUDE de solapamento e teste de concorrência (T-4) | M7-1 |
| M7-3 | Validações: `unit_id` vinculado ao caller, `ends_at > starts_at`, `guest_count ≥ 0`, ISO (T-3, T-6, T-8) | M7-1; M1 (vínculo unit–persona) |
| M7-4 | Transições de estado, `PATCH` e auditoría (T-10, T-14) | M7-2; M34 |
| M7-5 | Blackouts e bloqueio por OT ativa (T-11) | M11 |
| M7-6 | Reserva em nome com motivo e notificação M6 (T-12) | ADR-020; Q-5, Q-6 |
| M7-7 | Reconciliar `modulo-reservas.md` e as linhas M7 do catálogo (D-5) | CEO |
| M7-8 | Cobro de depósito (só se D-1 aprovar) | D-1; G-PAY; G-FISC; `Idempotency-Key` |

## Anexo: Conflitos de fonte

- Duas linhas com ID M7 no catálogo: `catalogo-modulos.md` L33 (canônico) e L39 (PWA duplicata), mais L41 (mercado).
- Épica de M7: `catalogo-modulos.md` L100 "E2 M12, M7 (opc.)"; [debate-critic.md](../../archive/2026-12/programa/debates/debate-critic.md) L34 "Post-MVP"; L326 "E2 GO diseño / NO-GO GA hardware"; L359 "E3 Reservas".
- G-TENANT: versão anterior deste arquivo dizia "abierto"; `critico-consolidado.md` L25 diz "en progreso" (2026-12-09).
- `critico-consolidado.md` L150 "E2 M12, M7" sem "(opc.)" do catálogo L100.
- Ordem: [debate-coo-detalle-es-co.md](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) L192 (M3→M4→M6→M7→M11+M23→M24) vs catálogo E1–E2.
- IDs de módulo: [debate-coo.md](../../archive/2026-12/programa/debates/debate-coo.md) usa M15–M17 para patrimonio/proveedores/multi-sede; debate-coo-detalle G0-1 usa M23/M24 e reserva M15–M18.
- Duplicata PWA: "Completo" (`modulo-reservas.md` L1–3) vs fixture (D-5).
- Shell DB: versão anterior deste arquivo dizia DB-A/DB-B sem atribuir; `modulo-reservas.md` L65 pede export de plantilla DB-B.

## Anexo: Verificação de links

Links relativos verificados por existência de arquivo antes da entrega (ver resposta final).
