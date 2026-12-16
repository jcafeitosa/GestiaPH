---
journal_head: 0155
proximo_slot: 0156
atualizado_em: 2026-12-16
status: accepted
owner: Banco de dados C
---

# Fila viva de migrations

Fonte única da fila. O draft #646 foi aposentado em favor deste arquivo:
a fila mora no repo, revisável, e quem mergeia migration a atualiza no
mesmo PR. Brain/guards apontam para cá; ninguém mantém cópia.

Conferido em 2026-12-12 contra `apps/api/db/migrations/meta/_journal.json`
da `main`: head `0116_auth_grants_policies`, próximo slot **0117**. Os turnos
0106–0116 já mergearam (recortes #698/#700/#701/#742/#749/#756/#774/#780/#782, o recorte do #244 dos
PRs originais #514/#659/#634/#597/#583/#466/#467/#595/#243/#244 e a identidade #807). Com o patch do #348, o head
passa a ser `0118_m42_gaos_usage_aggregate` (em revisão, ainda não mergeado). Quem mergeia atualiza
`journal_head`/`proximo_slot` e a linha do seu PR no mesmo PR.

| Slot | PR | Migration | Estado em 2026-12-12 | Bloqueio |
| --- | --- | --- | --- | --- |
| 0106 | #698 (recorte do #514) | M39 time entries | **mergeado** | — |
| 0107 | #700 (recorte do #659) | unit_type → catálogo unit_kind | **mergeado** | — |
| 0108 | #701 (recorte do #634) | varredura `TO public` → `gestiaph_app` | **mergeado** | — |
| 0109 | #742 (recorte do #597) | M34 audit_log append-only (P0) | **mergeado** (`e38c29ad`, 17/17) | — |
| 0110 | recorte do #583 | M24 vendors/contracts | **mergeado** (regra C: policies TO gestiaph_app; snapshot regenerado) | — |
| 0111 | recorte do #466 | M23 patrimonio | **mergeado** (regra C: 5 policies TO gestiaph_app; snapshot regenerado) | — |
| 0112 | recorte do #467 | M26 seguros | **mergeado** (regra C: 8 policies TO gestiaph_app; snapshot regenerado) | — |
| 0113 | recorte do #595 | M13 numeração DIAN | **mergeado** (revisão sênior final no turno; regra C: 2 policies TO gestiaph_app; snapshot regenerado) | — |
| 0114 | recorte do #243 | M18 mudanzas | **mergeado** (regra C: 2 policies TO gestiaph_app; snapshot regenerado) | — |
| 0115 | recorte do #244 | M19 LlmProvider/orçamento | **mergeado** (regra C: 3 policies TO gestiaph_app; snapshot regenerado; fronteira M19×M42 D-17/RN-17) | — |
| 0116 | identidade gestiaph_auth (grants e policies do pool de auth) | `auth_grants_policies` | **no turno** (PR de identidade; regra C: policies TO gestiaph_auth; snapshot regenerado do schema da `main` a partir de 0115) | — |
| 0117 | recorte do #348 | M42 Agent OS | **em revisão** (patch para Main; não mergeado; regra C: 13 policies TO `gestiaph_app`, 0 TO public, nenhuma TO `gestiaph_platform`; snapshot regenerado; tabelas `gaos_*`, rotas `/v1/gaos/*`, sem colidir com M19. Conversão regra C: as 7 policies de plataforma são TO `gestiaph_app` AND predicado platform-operator (precedente `coproperties_platform_operator_read`), escopadas por estado/escopo; a auditoria só tem SELECT+INSERT) | — |
| 0118 | recorte do #348 (slice 2) | M42 usage aggregate | **em revisão** (exceção regra C documentada no header da migration: função SECURITY DEFINER `gaos_platform_usage` do owner agrega por tenant via GUC; role `gestiaph_platform` só EXECUTE, sem policy nova e sem leitura de linhas de `gaos_ai_runs`; snapshot regenerado) | — |
| 0119 | porte do #231 | M5 pqrs persistence (assign/answer/escalate, pqrs_event) | **mergeado via porte** (regra C: policy `pqrs_event_tenant_isolation` TO `gestiaph_app`; snapshot regenerado via drizzle-kit; grants de coluna em `pqrs` aditivos ao grant 0013) | — |
| 0120 | porte do #232 | M25 convivencia persistence (caso, consulta, descargo, sanção, evento) | **mergeado** (regra C: 5 policies TO `gestiaph_app`; triggers `convivencia_*_append_only` e `convivencia_sanction_due_process_gate` fora do drizzle-kit, SQL hand-written; grants mínimos TO `gestiaph_app`) | — |
| 0121 | porte do #233 | M33 SAC persistence (sac_ticket, sac_ticket_event, sac_sla_policy, sac_category) | **em turno** (regra C: 3 policies TO `gestiaph_app`; trigger `sac_ticket_event_append_only` e INSERTs de defaults antes do `ENABLE RLS` no SQL hand-written; grants mínimos TO `gestiaph_app`; policies `sac_sla_policy_tenant_isolation`/`sac_category_tenant_isolation` com defaults NULL de plataforma visíveis ao tenant) | — |
| 0122 | porte do #625 | auth_jwks (tabela `jwks` do plugin jwt do Better Auth) | **em turno** (regra C: sem policy nova — RLS on sem policy e sem grant a `gestiaph_app`, mesmo modelo de 0015; snapshot 0122 derivado do 0121 sem declarar `jwks`, precedente das tabelas better-auth fora do `schema.ts`) | — |
| 0123 | porte do #220 | M4 parcel persistence (custody nas colunas de `parcel`, `parcel_event` append-only) | **em turno** (regra C: policy `parcel_event_tenant_isolation` TO `gestiaph_app`; triggers `parcel_status_transition_guard` e `parcel_event_append_only` fora do drizzle-kit, SQL hand-written; grants mínimos TO `gestiaph_app`: INSERT em `parcel`/`parcel_event` e UPDATE só nas colunas de custody; snapshot encadeado no 0122) | — |
| 0124 | porte do #219 | M3 portería (visits pré-autorizadas, `visit_events` append-only, `access_codes` de uso único, campos walk-in cifrados em `visitor_log`, `visitor_doc_key`) | **em turno** (regra C: 4 policies TO `gestiaph_app`; triggers `visit_events_immutable`/`visitor_log_guard` e função `visitor_log_purge_expired` fora do drizzle-kit, SQL hand-written; grants mínimos TO `gestiaph_app`; snapshot regenerado via drizzle-kit a partir de 0121) | slots 0122/0123 reservados aos portes anteriores na fila serial; `when` = max `when` da main (0121) + 300000 |
| 0125 | #665 | M69 intranet: corrige a ordem de `intranet_event_agenda_idx` para `(coproperty_id, starts_at, id)` — ordem da query da agenda; 0102 criava com `status` no meio | **em turno** (`DROP INDEX` + `CREATE INDEX`; snapshot 0125 derivado do 0124 só com o índice ajustado) | — |
| 0126 | #857 (#559/#561/#563) | M6 comunicações: `notification_request`, `delivery_attempt`, `contact_preference` | **mergeado** (regra C: 3 policies TO `gestiaph_app`; snapshot 0126 regenerado do `schema.ts` da main, reparando o drift de `parcel`/`visitor_log` já aplicado nas 0123/0124; o SQL da 0126 traz só as tabelas M6) | — |
| 0127 | #856 (#551/#552/#553) | M39 attendance: `attendance_policies`, `attendance_posts`, `attendance_shifts`, `attendance_exceptions`, `overtime_pre_approvals` | **mergeado** (renumerado de 0126 após o #857 mergear primeiro; regra C: 5 policies TO `gestiaph_app`; RLS ENABLE+FORCE; FK composta de tenant; grants SELECT/INSERT/UPDATE; snapshot regenerado do 0126 da main) | — |
| 0128 | #531/#534 | M13 fila fiscal: tabela `fiscal_queue_item` (item persistido da fila `a_emitir`) | **em turno** neste PR (regra C: policy `fiscal_queue_item_tenant_isolation` TO `gestiaph_app`; FORCE RLS, grants mínimos e trigger `fiscal_queue_item_guard` hand-written; snapshot regenerado via drizzle-kit a partir do 0127 da main) | renumera no turno se outra migration mergear antes |
| 0129 | #859 | M6 aprovação de crise (`announcement.approved_by` + check) e RLS de `edge_announce` (policy regra C `TO gestiaph_app`, FORCE) | **em turno** (renumerado de 0126 após #857/#856/#858; regra C: 1 policy TO `gestiaph_app`; GUCs `app.edge_announce_code_hash`/`poll_token_hash` para o pareamento pré-tenant; snapshot 0129 regenerado do schema com `prevId` do 0128 da main) | — |
| 0130 | este PR (#568/#569/#570) | M7 reservas: `reservation_blackout` + `reservation.motivo` | **em turno** (renumerado de 0126 após #857/#856/#858/#859; regra C: 1 policy `reservation_blackout_tenant_isolation` TO `gestiaph_app`; RLS ENABLE+FORCE; `PK/FK` compostas com `common_area`; grants SELECT/INSERT/DELETE; snapshot 0130 regenerado de schema.ts com `prevId` do 0129 da main, SQL só com as mudanças do turno) | motivo fica só na tabela; evento leva `hasMotivo` (decisão CTO); retenção Q-5 em follow-up |
| 0131 | #536/#538/#539/#546/#548/#549 | M36 núcleo: `approval` ganha `mode`, `signature_order`, `quorum_rule`, `currency_code`, `created_by`, `decided_at`; `approval_vote` ganha `vote`, `person_id`, `ip_hash`; novas `approval_record` e `approval_request` | **em turno** (renumerado de 0126 após #857–#860; regra C: 2 policies TO `gestiaph_app`, ENABLE+FORCE; grants mínimos; `approval_record` criado na criação e preenchido no fechamento, sem backfill em massa; snapshot 0131 regenerado de schema.ts com `prevId` do 0130 da main, SQL hand-written só com as mudanças do M36) | — |
| 0132 | #863 (#291) | Integridade da chave de tenant: FK direta `coproperty_id -> coproperties(id)` (`ON DELETE restrict`) nas 41 tabelas que não tinham (NOT VALID + VALIDATE) | **no turno** (sem policy nova; snapshot 0132 regenerado de schema.ts com `prevId` do 0131 da main) | — |
| 0133 | #863 (#289) | Platform outbox relay: `seq` identity (backfill determinístico) + `published_at`, guard de linha, policies e grants do relay (`gestiaph_relay`, UPDATE só de `published_at`) | **no turno** (regra C: 2 policies TO `gestiaph_relay`, justificadas no header e no PR; snapshot 0133 = 0132, tabela fora do `schema.ts`) | — |
| 0134 | este PR (#300/#301/#302/#304) | M62 onboarding (convite/aceite do administrador: `platform_admin_invitation`/`platform_admin_acceptance`, contagens do tenant) + M33 break-glass (`platform_support_session.break_glass`, fila L0) | **no turno** (renumerado de 0126 após #857–#863; regra C: policies novas TO `gestiaph_app`, exceção definer TO `gestiaph_owner` justificada no PR; tabelas de plataforma fora do `schema.ts`; snapshot 0134 derivado do 0133 da main com o CHECK de `platform_role_grant`) | #303/#306 parciais: roster/drill e tabletop dependem de ação humana |
| 0135 | frente dinheiro (#293–#299) | Convenção monetária única (`amount_minor` em todas as tabelas; `platform_invoice`/linha/nota de crédito `integer` → `bigint`, #294/#295) + M8 ledger (`billing_charge` com `fund_kind`, `payment_settlement` por transação Wompi única, `payment_allocation` append-only, `payment_intents.unit_id`) + regras `interest.late`/`cartera.funds` (#293/#298/#299) | **mergeado** (renumerado de 0130 após #864 mergear; regra C: 3 policies TO `gestiaph_app`; grants mínimos; trigger append-only; FORCE RLS; snapshot regenerado sobre 0134) | — |
| 0136 | este PR (#540/#541/#542) | M36 assinatura: `sign_envelope`, `sign_signer`, `sign_evidence` (envelope, signatários com OTP em hash, evidência selada) | **no turno** (renumerado de 0135 após #866 mergear; regra C: 3 policies TO `gestiaph_app`, ENABLE+FORCE; grants mínimos, `sign_evidence` append-only sem UPDATE/DELETE; FK compostas de tenant e a `approval`; snapshot 0136 regenerado de `schema.ts` com `prevId` do 0135 da main) | entrega real do OTP depende de D-5; pipeline do PDF selado em M36-4 |
| 0137 | este PR (#555, #556, #557) | ADR-036 B' fatia: função `app_enter_tenant_scope(text, uuid)` que deriva a identidade do tenant do token opaco de sessão | **no turno** (renumerado de 0135 após #866/#869 mergearem; regra C: nenhuma policy nova; função `SECURITY DEFINER` do dono com `search_path` fixado, `EXECUTE` só para `gestiaph_api`/`gestiaph_app`; sem mudança em `schema.ts`; snapshot 0137 = cópia do 0136 com `prevId` do 0136 da main, função fora do `schema.ts`) | revogação de `set_config` do `gestiaph_app` segue como etapa de go-live |
| 0138 | este PR (#395/#400/#402) | M10 fatia M10-1 (`assembly`, `assembly_item`, `assembly_vote` com unique por unidade) + M60 nota de crédito parcial (remove UNIQUE `invoice_id`, trigger soma ≤ total) | **no turno** (renumerado de 0135 após #866/#869/#871 mergearem; regra C: 3 policies TO `gestiaph_app`, RLS ENABLE+FORCE, PK/FK compostas por `coproperty_id`, grants mínimos; voto append-only; `platform_credit_note` é tabela de plataforma fora do `schema.ts`; snapshot 0138 gerado do schema.ts com `prevId` do 0137 da main) | ordem de aplicação D-1 segue `pendente contador` na parte legal |
| 0139 | este PR (#543/#544/#545) | M36/M53: `approval_module_ref_check` ganha `M53` (voto do consejo sobre retenção de fraude, RN-12) | **no turno** (renumerado de 0139 após o #395/#400/#402 mergear; sem policy nova — regra C: `approval_tenant_isolation` TO `gestiaph_app` já cobre as linhas M53; snapshot 0139 regenerado via drizzle-kit a partir do 0138 da main, SQL só o CHECK) | — |
| 0140 | este PR (#297) | M60 ledger FE da plataforma: `platform_fiscal_document` (factura/nota_credito do emissor plataforma, estados pendente→a_emitir→registrada, guard de transições) + `platform_client_account.tax_id_type/tax_id/legal_name` | **no turno** (renumerado de 0139 após #874 mergear; regra C: 3 policies TO `gestiaph_app` por grants de plataforma, ENABLE+FORCE, grants mínimos com UPDATE por coluna, uniques parciais factura/nota; tabelas de plataforma fora do `schema.ts`; snapshot 0140 = cópia do 0139 da main com prevId encadeado) | NIT/resolução/habilitação DIAN e documento fiscal do cliente no onboarding seguem externos (`pendente_configuracao`) |
| 0141 | este PR (#867) | M11→M7: `work_task.area_id/starts_at/ends_at` (triplo atômico, FK composta a `common_area`) + `reservation_blackout.work_task_id` (vínculo 1:1 da OT, FK composta a `work_task`, índice único parcial, CHECK de vínculo por `source`) | **no turno** (renumerado de 0139 após #874/#876 mergearem; regra C: nenhuma policy nova — as de `work_task`/`reservation_blackout` já cobrem as colunas; só grants de coluna `UPDATE` mínimos; snapshot 0141 regenerado do `schema.ts` via drizzle-kit com `prevId` do 0140 da main, SQL só com as mudanças do turno) | a concessão `UPDATE` de coluna em `reservation_blackout` é só para o sync da OT mover a própria linha; rotas admin seguem sem UPDATE |
| 0142 | este PR (#677, #678, #679, #680, #681, #682) | ONB-1: classe de recusa do nome legal completa (todo Cc exceto TAB..CR + todo Cf + fillers/tags, code points explícitos) em `platform_create_tenant_shell` + backfill de `won_lead_id` refeito sob o owner (policies temporárias TO `gestiaph_owner` pinadas em `current_user`, dropeadas na mesma migration) | **no turno** (renumerado de 0139 após #874/#876/#878 mergearem com a main em 0141; sem policy líquida nova — exceção regra C temporária justificada no header; snapshot 0142 = cópia do 0141 com ids novos, função fora do `schema.ts`) | contas legadas sem match ficam `won_lead_id` NULL por desenho (ADR-050): `tenant_created` falha `lead_not_found` |
| 0143 | #868 | M7 retenção do motivo: `reservation.motivo_purged_at` + CHECK + índice parcial de purga; trigger `reservation_motivo_guard` e função `reservation_motivo_purge_expired` (SECURITY DEFINER, GUC do tenant) hand-written, mesmo formato da 0124 | **no turno** neste PR (renumerado de 0142 para 0143 após a main mergear a 0142 ONB-1 (#875); sem policy nova — regra C preservada, RLS da `reservation` intacta; grants mínimos: `EXECUTE` da função só a `gestiaph_app`, sem UPDATE em `motivo`; snapshot 0143 = conteúdo do snapshot do PR encadeado no 0142 da main, SQL só com as mudanças do turno + hand-written) | prazo provisório de 12 meses, revisão jurídica pendente |
| 0144 | este PR (#433, #434, #435, #436, #437, #438, #439) | Lote segurança/RLS RF-161–RF-167: FORCE em `platform_role_grant`/`wompi_webhook_events` (+ policies owner justificadas); `search_path` com `pg_temp` por último nos DEFINER e em `platform_support_session_active`, GUC do convite limpo na função; 97 policies `*_support_session_read` TO `gestiaph_app` (cobertura pós-0025, exclusões com motivo no teste de inventário); 13 índices de FK/`coproperty_id`; 7 FKs compostas `(user_id, coproperty_id) -> memberships` NOT VALID (+ FK direta de tenant em `payment_settlement`/`payment_allocation`); ids `pqrs-`/`res-`/`inc-` aleatórios e DROP das 3 sequências globais | **no turno** (renumerado de 0143 para 0144 após #880 mergear com a main em 0143; regra C: 97 policies TO `gestiaph_app` + 3 policies owner justificadas no header da migration; snapshot 0144 regenerado do `schema.ts` com `prevId` do 0143 da main) | VALIDATE das FKs NOT VALID fica como follow-up após limpeza de órfãos em produção |
| 0145 | este PR (#445, #447, #448) | RF-175: relay de tenant no login próprio `gestiaph_relay` — grants SELECT + UPDATE(`published_at`) em `event_store` e policies `event_store_relay_select`/`event_store_relay_update` com o predicado de tenant por GUC; fetch/mark passam para a conexão do relay | **no turno** (exceção regra C justificada no header da migration e no ADR-024: policies TO `gestiaph_relay` só no SQL da migration, precedente do relay de plataforma 0133 — o guard de fila admite só `gestiaph_app`/`gestiaph_owner` em `pgPolicy` do `schema.ts`; snapshot 0145 = cópia do 0144 com `prevId` encadeado, sem declarar as policies) | renumera no turno se outra migration mergear antes |
| 0146 | este PR (#451) | RF-179 vídeo: `edge_device_cert_fingerprint_uq` global → único por copropiedad `(coproperty_id, cert_fingerprint)`; retenção de mídia de borda — trigger guard `edge_event_media_guard` + função `edge_event_media_purge_expired` (limpa `snapshot_ref` e `plate_hash` após a retenção, default 30 dias, faixa 7–365) | **no turno** (nenhuma policy nova — regra C preservada, RLS intacta; função SECURITY DEFINER com GUC conferido dentro, `EXECUTE` só a `gestiaph_app`; snapshot 0146 = cópia do 0145 com `prevId` encadeado e o índice novo) | prazos provisórios (spec M71 §7, revisão jurídica pendente); renumera no turno se outra migration mergear antes |
| 0147 | este PR (#401) | RF-129 ledger M8 append-only: guards `billing_charge_guard`/`payment_settlement_guard` (identidade econômica imutável, DELETE recusado, transições de status legítimas) + grants de UPDATE por coluna a `gestiaph_app`; `payment_allocation` já era append-only desde a 0135 | **no turno** (nenhuma policy nova — regra C preservada, RLS intacta; triggers/grants hand-written fora do drizzle-kit; snapshot 0147 = cópia do 0146 com `prevId` encadeado) | renumera no turno se outra migration mergear antes |
| 0148 | este PR (#386, #387, #389) | RF-114/115/117: `app_enter_tenant_scope` recusa conta de cliente `suspended`/`closing`/`closed` (kind `coproperty` ou `management_company`); helpers SECURITY DEFINER `app_platform_account_status` (status para as leituras de sessão do ending) e `app_expire_pending_invitations` (offboarding do closing) | **no turno** (renumerado de 0147 após o #899 mergear com a main em 0147; regra C: 2 policies novas TO `gestiaph_app` — `platform_client_account_scope_status_read` e `membership_invitation_offboarding_update`, esta declarada em `schema.ts`; funções SECURITY DEFINER do owner com `search_path` fixado, `EXECUTE` só a `gestiaph_app`, precedente 0137; snapshot 0148 = cópia do 0147 da main com `prevId` encadeado e a policy nova, funções fora do `schema.ts`) | renumera no turno se outra migration mergear antes |
| 0149 | este PR (#407, #408, #409) | RF-135/136/137 M62: run ganha estados terminais `failed`/`cancelled` e step `cancelled`; novos step codes `payments_configured`, `fiscal_configured`, `users_invited`, `migration_completed`; `platform_tenant_counts` vira superset counts-only (`fiscal_ranges`, `active_users`) | **no turno** (nenhuma policy nova — conferência regra C: só CHECKs alargados e função SECURITY DEFINER do owner com `search_path` fixado (`pg_catalog, public, pg_temp`, hardening 0144), `EXECUTE` só a `gestiaph_app` com `REVOKE` de PUBLIC; snapshot 0149 = cópia do 0148 com `prevId` encadeado, tabelas `platform_onboarding_*` fora do `schema.ts`) | sem bloqueio; Wompi/DIAN por credencial/configuração em runtime, M31 sem ferramenta (gate G-MIGRATION-ADMIN) |
| 0150 | #945 (consolidação de CI da main; RF-162 #434) | RF-162: `app_enter_tenant_scope`, `app_platform_account_status` e `app_expire_pending_invitations` voltam a terminar o `search_path` com `pg_temp` (a 0148 os tinha reescrito sem ele) | **mergeado** (`f5aa87a84`) | o slot 0150 de #891 está ocupado: esse PR renumera para 0151 no próprio turno |
| 0151 | #891 (#633) | CISO #633: `audit_log.key_id` + `audit_log_head.last_key_id` — coluna `key_id` char(8) NOT NULL com sentinela `00000000` (legado), CHECK hex 8, índice; `audit_log_head.last_key_id` idem; sentinela omitida em `canonicalRow` para preservar MACs legados; `key_id` propagado em checkpoints (legados sem o campo seguem verificando); `loadAuditChainKey` lê de file mount (`AUDIT_CHAIN_HMAC_KEY_FILE`) em produção | **no turno** (renumerado de 0150 após o #945 ocupar o slot com a 0150 RF-162; nenhuma policy nova — regra C preservada, RLS intacta; snapshot 0151 com `prevId` do snapshot 0150 da main, conferido: schema do snapshot 0150 da main é idêntico ao do 0149 exceto id/prevId, e o diff do snapshot do #891 sobre o 0149 é só colunas/checks/índice de `audit_log`/`audit_log_head`; trigger `audit_log_chain` grava `last_key_id` no head) | — |
| 0152 | #905 (#314, #421) | RF-027/RF-149: `retention_policy` global por (país, categoria) com defaults sem prazo (fail-closed), `access_audit_log.purged_at` + guard/função `access_audit_log_purge_expired` (anonimiza, nunca DELETE) e `coproperties.real_personal_data_enabled` default false | **no turno** (renumerado de 0153 após o #891 ocupar 0151 via recorte #964; regra C: 1 policy nova `retention_policy_app_read` TO `gestiaph_app` USING (true), SELECT-only, global sem tenant — allow-list no inventário RLS; RLS sem FORCE, exceção documentada NO_FORCE; função SECURITY DEFINER do owner com GUC conferido dentro e `search_path` com `pg_temp` por último, `EXECUTE` só a `gestiaph_app`; snapshot 0152 regenerado do snapshot 0151 da main + schema do PR, com `prevId` encadeado; seed `retention` incluído) | prazos finais pendentes de parecer (linhas nascem com `period_months` NULL) |
| 0153 | #969 (recorte do #918; #398, #404) | M60 metering (RF-132/#404): `saas_plan`, `saas_subscription`, `saas_usage_counter` + M13 motor de retenção (RF-126/#398): `saas_retention_rule` e `saas_retention_applied`; 5 tabelas com `coproperty_id`, RLS ENABLE+FORCE e policy TO `gestiaph_app` | **mergeado** (`11bb722f6`, 2026-12-16; journal idx 153 na `main`) | — |
| 0154 | #963 (preferências pessoais da conta) | `user_preferences` (migration hoje em `0153_user_preferences.sql`, a renumerar para 0154 no PR da FE) | **reservado** (Carlos, 2026-12-16, exceção à regra 1: reserva explícita, não número de turno; a FE renumera a migration no próprio PR, a partir da `main`, e roda o CI de novo) | sem merge até a #963 ficar verde (hoje BEHIND, com falhas de OpenAPI, inventário de rotas e FORCE RLS) |
| 0156 | #342 (grants de `memberships.roles` e `management_companies.legal_name`) | `ALTER ... GRANT` de coluna para `gestiaph_app`, com teste vermelho antes da migration | **reservado** (Carlos, 2026-12-16; slot não segurado: renumera para o próximo livre no merge, regra do coordenador) | nasce só depois do merge da #999; parecer da Segurança anexado no PR |
| 0155 | #1049 (lock-scope: `lock_ai_kill_global` e `lock_rate_limit_bucket`, SECURITY DEFINER) | `ai_kill_global_lock` (singleton owner-only) e 1024 buckets de `public_rate_limit_lock`, ambos sem privilégio para PUBLIC nem roles de app | **reservado** (coordenador, 2026-12-16: slot livre = maior entre journal da main (0154) e reservas (0155), mais 1; renumerado para 0155 pelo coordenador em 2026-12-16, sem reserva de slot) | mergeia com auto-merge após a main e CI verdes; próximos da fila: #1055 e #1059 |
| — | demais PRs com migration (#625, pilha F2 etc.) | várias | sem slot até o turno | numeração antiga nos corpos é morta; entram na tabela quando o turno for marcado |

Higiene de journal (RF-165, #437): as lacunas de `idx` 0023, 0024, 0036, 0045, 0046, 0048 e
0054–0080 são históricas e definitivas (nunca existiram ou foram renumeradas antes da fila);
são inofensivas porque o migrator aplica pela ordem do journal com `when` crescente. O arquivo
órfão `0002_tenant_rls_empty_guc.sql` foi removido pelo guarda da fila (#704). Os `when` de
0029/0030/0032 estão fora da ordem numérica da tag, mas estritamente crescentes por `idx` —
não renumerar. O `prevId` do snapshot 0047 apontava para um snapshot inexistente (renumeração
da 0046 apagada); reparado para o snapshot 0042 neste PR (migration 0144), e
`scripts/check-migration-journal.mjs` agora falha em órfão `.sql` sem entrada, entrada sem
`.sql` e `prevId` quebrado.

Ordem dos próximos turnos (inventário 2026-12-12): #348 (slots 0117/0118 em revisão neste PR) →
plano mestre (ondas). Só o próximo slot (0119) está
confirmado; os demais números nascem no turno (regra 1), nunca por reserva.

## Regras da fila

1. **Um turno por vez.** Número e `when` seguem a ordem de merge, nunca a
   de reserva: no turno, número = `max(idx)+1` do journal da `main`,
   `when` = maior `when` da `main` + 100000.
2. **Renumerar só no turno.** PR fora do turno mantém a migration fora do
   journal; vermelho de DB/drift nesse estado é esperado — o sinal que
   manda é o check `migration-queue`.
3. **Snapshot regenerado no turno** (do 2º turno em diante, sempre):
   `prevId` = snapshot antecessor na `main`; trocar só o `prevId` não
   basta — regenerar a partir do schema da `main` + a migration do turno.
4. **Quem mergeia migration atualiza esta fila no mesmo PR** (head, próximo
   slot, linha do PR). Quem abre PR com migration entra na tabela sem slot.
5. **Regra C:** policy nova nasce `TO gestiaph_app` (ver
   [README](README.md) e [rls-e-roles](rls-e-roles.md)); exceção owner/
   definer `TO gestiaph_owner` com justificativa no PR.
6. Migration com RLS/GUC novo pede parecer de Segurança C no PR.

Histórico: a alocação antiga (`docs/programa/migracoes-alocacao.md`, tabela
0084–0131) está superseded e não corresponde ao que mergeou.

## Reversão da 0117 (M42 Agent OS)

Reverter a 0117 descarta todos os dados das tabelas `gaos_*` (runs, tool calls,
mandatos, aprovações, kill switch e auditoria). Só execute depois de confirmar
que não há produção usando o módulo. Rode como `gestiaph_owner`, dono das
tabelas, numa transação. Não há arquivo `down`; o SQL fica aqui:

```sql
BEGIN;
DROP TABLE IF EXISTS "gaos_tool_calls" CASCADE;
DROP TABLE IF EXISTS "gaos_kill_switch_audit" CASCADE;
DROP TABLE IF EXISTS "gaos_approval_requests" CASCADE;
DROP TABLE IF EXISTS "gaos_ai_runs" CASCADE;
DROP TABLE IF EXISTS "gaos_kill_switch" CASCADE;
DROP TABLE IF EXISTS "gaos_agent_mandates" CASCADE;
DROP FUNCTION IF EXISTS "tool_calls_append_only"();
DROP FUNCTION IF EXISTS "kill_switch_audit_append_only"();
DROP FUNCTION IF EXISTS "gaos_run_transition_allowed"(text, text);
DROP FUNCTION IF EXISTS "ai_runs_guard_update"();
DROP FUNCTION IF EXISTS "agent_mandates_guard"();
DROP FUNCTION IF EXISTS "approval_requests_guard"();
DROP FUNCTION IF EXISTS "kill_switch_guard"();
DROP FUNCTION IF EXISTS "gaos_kill_active_runs_global"();
COMMIT;
```

Os `DROP TABLE ... CASCADE` levam junto triggers, policies, índices e grants
das tabelas. O role `gestiaph_platform` não é removido, porque outros objetos
podem depender dele. Na reversão do PR, também saem a entrada `idx 117` do
`_journal.json`, o snapshot `0117_snapshot.json` e a linha `0117` desta fila
(`journal_head` volta para `0116`).

## Reversão da 0118 (M42 usage aggregate)

Só remove a função agregadora; nenhuma tabela é tocada:

```sql
BEGIN;
DROP FUNCTION IF EXISTS "gaos_platform_usage"(timestamptz, timestamptz);
COMMIT;
```

Na reversão do PR, também saem a entrada `idx 118` do `_journal.json`, o snapshot `0118_snapshot.json` e a linha `0118` desta fila.

## Reversão da 0123 (M4 parcel persistence)

Descarta as colunas/constraints de custody somadas a `parcel` e a tabela
`parcel_event` inteira. Só execute depois de confirmar que não há produção
usando o módulo. Rode como `gestiaph_owner`, dono das tabelas, numa
transação. Não há arquivo `down`; o SQL fica aqui:

```sql
BEGIN;
DROP TABLE IF EXISTS "parcel_event" CASCADE;
DROP FUNCTION IF EXISTS "parcel_status_transition_guard"();
DROP FUNCTION IF EXISTS "parcel_event_append_only"();
ALTER TABLE "parcel" DROP CONSTRAINT IF EXISTS "parcel_unit_fk";
ALTER TABLE "parcel" DROP CONSTRAINT IF EXISTS "parcel_client_event_unique";
ALTER TABLE "parcel" DROP CONSTRAINT IF EXISTS "parcel_status_check";
ALTER TABLE "parcel" DROP CONSTRAINT IF EXISTS "parcel_delivery_proof_method_check";
ALTER TABLE "parcel" DROP CONSTRAINT IF EXISTS "parcel_delivered_proof_check";
ALTER TABLE "parcel" DROP CONSTRAINT IF EXISTS "parcel_signature_ref_check";
ALTER TABLE "parcel" DROP CONSTRAINT IF EXISTS "parcel_otp_pair_check";
ALTER TABLE "parcel" DROP CONSTRAINT IF EXISTS "parcel_otp_required_check";
ALTER TABLE "parcel" DROP CONSTRAINT IF EXISTS "parcel_otp_attempts_check";
DROP INDEX IF EXISTS "parcel_unit_status_idx";
DROP INDEX IF EXISTS "parcel_status_received_idx";
ALTER TABLE "parcel" DROP COLUMN IF EXISTS "unit_id";
ALTER TABLE "parcel" DROP COLUMN IF EXISTS "carrier";
ALTER TABLE "parcel" DROP COLUMN IF EXISTS "tracking";
ALTER TABLE "parcel" DROP COLUMN IF EXISTS "status";
ALTER TABLE "parcel" DROP COLUMN IF EXISTS "notified_at";
ALTER TABLE "parcel" DROP COLUMN IF EXISTS "delivered_at";
ALTER TABLE "parcel" DROP COLUMN IF EXISTS "delivered_to_person";
ALTER TABLE "parcel" DROP COLUMN IF EXISTS "delivery_proof_method";
ALTER TABLE "parcel" DROP COLUMN IF EXISTS "signature_ref";
ALTER TABLE "parcel" DROP COLUMN IF EXISTS "otp_hash";
ALTER TABLE "parcel" DROP COLUMN IF EXISTS "otp_expires_at";
ALTER TABLE "parcel" DROP COLUMN IF EXISTS "otp_attempts";
ALTER TABLE "parcel" DROP COLUMN IF EXISTS "client_event_id";
COMMIT;
```

Na reversão do PR, também saem a entrada `idx 123` do `_journal.json`, o snapshot `0123_snapshot.json` e a linha `0123` desta fila (`journal_head` volta para o head anterior).
