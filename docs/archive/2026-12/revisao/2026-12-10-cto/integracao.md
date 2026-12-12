---
title: Revisão CTO 2026-12-10, integracao (relatório completo)
status: draft
locale: pt-BR
last_updated: 2026-12-10
owner: CTO
---

# Revisao de integracao entre modulos GestiaPH (arquiteto de integracao)

Base: main em /home/user/gestiaph, somente leitura. Caminhos relativos a apps/api/src salvo indicacao. 14 achados (3 P0, 7 P1, 4 P2).

## Confirmacoes pedidas
- Relay do outbox NAO existe. event_store tem `published_at` e indice parcial (db/schema.ts:693-696) e o ADR-024:51 admite "relay ainda nao existe". Nenhum codigo le `published_at IS NULL`, nem faz subscribe/JetStream. `outbox_relay` e so um codigo de job em modules/platform/ops.ts:28.
- Existem DUAS outboxes: `event_store` (events/event-store.ts) e `platform_outbox_event` (modules/platform/sales.ts:190, onboarding.ts:235, ops.ts:128 e 224). Nenhuma tem consumidor.
- Eventos publicados em event_store: 5 tipos, todos sem consumidor: `access.support_session.started.v1` (modules/platform/handlers.ts:18), `call.token.issued.v1` (livekit/handlers.ts:42), `call.recording.consented.v1` e `call.recording.started.v1` (livekit/recording-handlers.ts:23-24), `security.alert.raised.v1` (security/alert-rules.ts:13).
- Eventos que as specs exigem e o codigo NAO emite: pqrs, reservas, paqueteria, mantenimiento, aprobaciones, coeficientes, membresias. Nenhum handler de modules/operations, governance, directorio ou finance chama appendEvents.

## P0

### P0-1. Eventos sem relay nem consumidor, e dominios criticos sem evento (F1, F8 em conjunto)
- events/event-store.ts:68 (appendEvents), db/schema.ts:693, docs/architecture/adr/ADR-024-event-store-postgres.md:51.
- Os 5 eventos gravados nunca saem do Postgres. PQRS (modules/operations/store.ts:233-250), reservas (store.ts:308-365), aprovacoes e coeficientes (modules/directorio/service.ts:339) mudam estado sem evento, entao M14, M6, M19 e M34 nao tem o que assinar.
- Correcao: aceitar o ADR-020 e implementar um relay `SELECT ... WHERE published_at IS NULL FOR UPDATE SKIP LOCKED` com handler idempotente por event_id. Fixar um catalogo de eventos `<contexto>.<agregado>.<fato>.v1` e emitir eventos nas transicoes de pqrs, reservation, work_task, approval e unit_membership. Unificar `platform_outbox_event` (topicos `platform.lead.won`, fora do EVENT_TYPE_PATTERN, events/event-store.ts:10) no mesmo mecanismo ou documentar a excecao.
- Frente: F8 (dono do relay e dos eventos de operacao). F1 e F2 fornecem os eventos de identidade e acesso.

### P0-2. unit_id em texto livre sem FK nas tabelas de operacao (F1 + F2)
- db/schema.ts:893 (`reservation.unit_id text`), db/schema.ts:1001-1010 (`parcel.recipient_unit text`), `visitor_log` (schema.ts ~987). Compare com `unit_membership`, que tem FK composta (unit_id, coproperty_id) -> unit em schema.ts:518-540 e com `unit_id_coproperty_unique` (schema.ts:263). Seed usa unitId "1204" (modules/operations/store.ts:484).
- `unit.id` e uuid e as tabelas de operacao guardam texto como "1204". Podem apontar para unidade inexistente ou de outra copropiedade. A RLS filtra por coproperty mas nao valida a unidade. POST /v1/reservations aceita qualquer `unit_id` (modules/operations/handlers.ts:275-294).
- Correcao: migrar para `unit_id uuid` com FK composta (unit_id, coproperty_id) -> unit(id, coproperty_id) em reservation, parcel e visitor_log. Validar na rota que a unidade pertence ao usuario via unit_membership (hoje nao ha vinculo usuario->unidade para reservas, ver comentario em handlers.ts:220). Ajustar packages/contracts/src/reservations.ts para `z.string().uuid()`.
- Frente: F1 (migracao e FK) com F2 (reservas, paqueteria, porteria).

### P0-3. Duas fontes de tenant/papel: dev-store e memberships do banco (F1)
- tenant/guard.ts:12-30 (dev) versus 33-45 (prod). db/schema.ts:~777 "No FK on coproperty_id: the dev tenant store is the source of truth". approval, obligation, pqrs, common_area, reservation, work_task, security_incident, sac_ticket, visitor_log e parcel nao tem FK para `coproperty` (schema.ts:848-1010). Apenas event_store, oncall e wifi tem FK (schema.ts:260, 307, 679).
- Dados de operacao podem existir para copropiedades que nao estao em `coproperty`, e a exclusao de copropiedade nao protege nem remove esses dados. Papeis em dev-store.ts:23-72 nao passam pelo mesmo caminho de validacao que `memberships.roles` (sem CHECK de papeis validos em `memberships`; a unica CHECK esta em membership_invitation, migrations/0010_m2_invitations_audit.sql:20).
- Correcao: adicionar FK `coproperty_id -> coproperty(id)` (ON DELETE RESTRICT) em todas as tabelas de dominio; CHECK de `memberships.roles <@ RoleId[]`; fazer o seed de dev gravar em `coproperty` e `memberships` reais e remover dev-store como fonte de verdade.
- Frente: F1.

## P1

### P1-1. PQRS roteia por rotulo, nao cria trabalho (F2 + F8)
- modules/operations/store.ts:233-250 grava `routed_to` (CHECK schema.ts:~866) e nao cria `work_task` nem ticket SAC/incidente. `work_task.source_type='pqrs'` (schema.ts:937-938) so existe no seed (store.ts:500). PQRS tambem nao tem `unit_id`, solicitante ou autor.
- Correcao: no create/route de PQRS, no mesmo tx, inserir `work_task` com source_id=pqrs.id (M11), e `security_incident` quando routed_to=M21; emitir `operations.pqrs.routed.v1`. Adicionar `requester_user_id` e `unit_id` (FK composta).
- Frente: F2 (PQRS, convivencia) com F8 (work_task).

### P1-2. Wompi: webhook so persiste, nao liquida nada (F3)
- payments/wompi-routes.ts:140-141 ("Events are stored only... not implemented, E3 NO-GO"). Tabela wompi_webhook_events (schema.ts:659) so tem transactionId/status. Nao ha payment_intent, charge, ledger nem referencia de unidade/copropiedade; `reference` de checkout nao liga a tenant. modules/finance/handlers.ts:14-36 devolve 501.
- Correcao: criar payment_intent(coproperty_id, unit_id FK composta, reference unica, amount) ligada ao checkout-signature; consumir wompi_webhook_events via o relay do P0-1 e mapear `transaction.updated` para pago/estornado e para o ledger M8/M35. Emitir `finance.payment.confirmed.v1`.
- Frente: F3.

### P1-3. Contrato finance/month-close diverge da rota (F3)
- packages/contracts/src/finance.ts:3-8 (`monthCloseSchema`) versus modules/finance/handlers.ts:30-36 (resposta 501 `{error,message}`) e rota app.ts:249-250/161. O contrato nao modela o erro e nenhum teste de paridade cobre isso.
- Correcao: usar discriminated union (ok | not_implemented) ou nao exportar o schema ate existir implementacao. Estender o padrao de `contracts-parity.test.ts` para operations, governance e finance.
- Frente: F3.

### P1-4. Contratos cobrem so parte das rotas; a API nao os usa (F8 coordenando todas)
- packages/contracts/src so tem council, finance, governance, operations (obligations, pqrs), reservations, security (incidents), tenant, workforce. Sem schema para /v1/sac/tickets, /v1/porteria/visitors, /v1/parcels/pending, units, persons, coefficients, wifi, oncall, security/alerts, calls/token, payments/wompi, platform/*. A web valida visitors/parcels com type guards manuais (apps/web/src/api/operations.ts:6-31, 70-75).
- A API so importa o contrato de tenant (tenant/invitations.ts, tenant/routes.ts); store.ts redefine os tipos (operations/store.ts:36-100). Drift e possivel sem teste que falhe.
- Correcao: schemas zod para as rotas faltantes, reusados na API (parse da resposta em teste) e na web. Teste de paridade tipo `contracts-parity.test.ts` para cada contrato.
- Frente: F8 (operacao) lidera, cada frente fornece seus schemas.

### P1-5. Papeis exigidos pelas specs e ausentes de roles.ts (F2, F4, F5, F7)
- auth/roles.ts:6-24 tem 17 papeis. Faltam: `sac_agent`, `helpdesk_admin` (M33-sac.md:58,246 D-5, aceito), `legal_external` e `legal_ops_l1` (M22-gestion-juridica.md:55,237 D-6; M16-documentos-contratos.md:308 D-8, aceito), `consejo` como nome de produto. M43 (portal proveedor) e M52 (equipo operativo) tambem nao tem papel. `INVITABLE_ROLES` esta fixo ao teste `tenant/contracts-parity.test.ts` e a CHECK da migration 0010:20 so lista 12 papeis. Adicionar papel exige mexer em roles.ts, contratos, CHECK e rotulos (ROLE_LABEL_ES_CO).
- Correcao: acrescentar os papeis aceitos em roles.ts, ROLE_LABEL_ES_CO, INVITABLE_ROLES e nova migration com CHECK. Papel de proveedor deve ficar fora de `memberships` (principal externo ligado a vendor_id, ver M43).
- Frente: F2 (sac_agent, helpdesk_admin), F7 (legal_*), F5 (proveedor). Dono da mudanca em roles.ts: F1.

### P1-6. Ingestao edge/MQTT inexistente na API (F2 + F6, dono F8)
- Nenhum codigo TS usa MQTT_BROKER (compose.yaml:86, .env.example:18). health.ts:31-46 reporta mqtt "not_configured". `edge_event` (schema.ts:454-480) e `security_alert` nao tem escritor (grep de `edgeEvents` so acha o schema). `work_task.source_type='mqtt'` existe (schema.ts:938) sem produtor. edge/event-contract.ts valida o envelope, mas nao ha subscriber nem rota. Mosquitto tem ACL por agente (infra/mqtt) sem mapeamento de topico para coproperty_id no lado da API.
- Correcao: servico subscriber (ou rota autenticada por device) que valida com event-contract.ts, grava edge_event com FK composta device/camera, aplica security/alert-rules.ts e cria work_task/alerta. Preencher o check mqtt em health.ts.
- Frente: F2 (acesso/seguranca, M12, M21, M71) com F8 (work_task).

### P1-7. LiveKit: webhook nao esta roteado e nao grava evento (F6)
- infra/livekit/livekit.yaml:11 ("Webhooks are wired in slice 2... Not enabled here"), livekit/webhooks.ts:1-2 (persistencia pendente), app.ts nao registra rota de webhook LiveKit. Sem webhook, o estado `call.recording.*` nunca fecha: so ha `started` e `consented` (livekit/recording-handlers.ts:23-24), sem `egress_ended`/`stopped`; retencao (livekit/recording-retention.ts) fica sem gatilho de fim. Na API, compose.yaml:98-100 usa `LIVEKIT_*:-` (vazio permitido).
- Correcao: expor POST /v1/webhooks/livekit com verificacao de assinatura ja implementada, mapear room -> coproperty_id, gravar `call.recording.finished.v1` e `call.participant.*`. Declarar `webhook.urls` em livekit.yaml e falhar no boot em producao se LIVEKIT_* estiver vazio quando o recurso estiver ligado.
- Frente: F6.

## P2

### P2-1. Reservas: quem pode reservar e para qual unidade (F2)
- modules/operations/handlers.ts:144 permite admin_ph/residente/copropietario criar com qualquer unit_id; nao ha vinculo usuario->unidade na rota (handlers.ts:220 admite). Para a listagem a regra e restritiva e para a criacao e aberta. `livekit/handlers.ts:21` ja usa `hasActiveUnitMembership`.
- Correcao: reaproveitar `hasActiveUnitMembership` no create e filtrar a listagem por unit_membership para residente/copropietario.
- Frente: F2.

### P2-2. Ecossistemas: plataforma vs administradora vs copropiedad vs residente (F1)
- `Role` mistura `platform_*` (nivel plataforma) com papeis de copropiedad (auth/roles.ts:7-27), mas `platform_*` vem de `platformRoleGrants` (db/schema.ts:46, modules/platform/guard.ts:73-78) e nao de `memberships`. Roles de administradora (`director`) vivem em `memberships` por copropiedad com `management_company_id` (schema.ts:122-135). Specs falam de L1 de administradora e `helpdesk_admin` (M33-sac.md:36,58) sem camada propria no codigo. `directorio/handlers.ts:94-111` deriva `level` (admin/director/consejo/staff) localmente. O CHECK de invitation exclui platform_* (0010:20), mas o tipo RoleId inclui, entao o compilador nao impede uso incorreto em rota de copropiedad.
- Correcao: separar tipos `PlatformRoleId`, `ManagementRoleId` e `CopropertyRoleId`; guard de copropiedad aceita so o terceiro. Documentar a matriz em docs/product/personas-consejo-roles-rbac.md.
- Frente: F1.

### P2-3. Aprovacoes (M36) nao se ligam ao objeto aprovado (F4)
- db/schema.ts:778-830 (approval/approval_vote, sem coluna de objeto) e packages/contracts/src/governance.ts:3-14 (`module_ref` M36/M32/M10). Nao ha FK nem `subject_type/subject_id`; M45 (tesoreria) e M10 (asambleas) nao conseguem ancorar uma aprovacao em pagamento/acta.
- Correcao: adicionar `subject_type`, `subject_id`, e evento `governance.approval.decided.v1` para M35/M45 consumirem.
- Frente: F4 com F3.

### P2-4. Plataforma: leads, conta e copropiedad sem referencia (F5)
- modules/platform/sales.ts:186-190 cria `platform_client_account` com `ref_id null` e `platform.lead.won` sem consumidor; onboarding.ts:207-236 muda para `active` e emite `platform.onboarding.ready` sem criar `management_company` ou `coproperty`. Billing (platform/billing.ts) nao liga a Wompi nem a pagos de administradora.
- Correcao: no onboarding, no mesmo tx, criar management_company/coproperty e preencher ref_id; emitir pelo relay do P0-1.
- Frente: F5 (marketplace/fornecedores) para as cadeias de vendor; F1 para criar management_company/coproperty.

## O que NAO verifiquei
- Specs M10, M13, M17-M20, M23-M31, M35, M38-M42, M44-M53, M65 e M71 so foram cruzadas por grep, nao lidas por completo; nao conferi todas as referencias entre specs.
- apps/web, apps/marketing e design-system: so contratos e fetchers de operations; nao validei telas nem papeis usados no front.
- Migrations SQL: li a 0010 e conferi schema.ts; nao conferi RLS, triggers e GRANTs de cada migration, nem se as FKs sugeridas ja existem em migration mais nova que o schema.
- Nao executei testes, bun, Docker, Mosquitto ACL real, Wompi sandbox, nem LiveKit; so leitura de codigo.
- integrations/agents e openbot (MCP), push, cctv, comms, compliance, wifi/RADIUS e oncall ficaram fora, salvo menções pontuais.
- Nao verifiquei se existe branch/PR com relay ou FKs ainda nao mergeados.
