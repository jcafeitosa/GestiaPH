---
status: accepted
owner: Banco de dados C + FDE C
last_updated: 2026-12-12
---

# Seed demo

Como semear os dados de demonstração e o que eles cobrem — e o que não
cobrem. Logins por persona e roteiro: `docs/demo/` (frente FDE).

## Como rodar

```bash
SEED_DEV_PASSWORD='<≥12 caracteres>' bun run --cwd apps/api seed
```

Guardas (`apps/api/src/db/seed/context.ts`, importado antes de qualquer
escrita): só `NODE_ENV=development|test`; `SEED_DEV_PASSWORD` obrigatória
com ≥12 caracteres e nunca impressa. Entrada: `apps/api/src/db/seed.ts`
→ registro em `apps/api/src/db/seed/index.ts`. Idempotente: IDs estáveis
e `onConflictDoNothing`; rodar de novo não duplica. O CI roda o seed duas
vezes (`demo-seed`) para provar a idempotência.

## Estrutura semeada

IDs estáveis em `seed/context.ts`: 2 administradoras (A `11111111-…`,
B `44444444-…`) e 4 copropiedades — A `22222222-…` e B `33333333-…` da
administradora A, C `55555555-…` da B, D `66666666-…` com vínculo
SUSPENDIDO (mostra o estado do vínculo na sessão). Etapas ordenadas em
`SEED_STEPS`: tenants → users → memberships → residents → intranet →
workforce → spatial → operations → governance (9 etapas; a ordem importa
porque as linhas referenciam as anteriores).

Exceções fora de `seed/modules/`: operations, governance e signatures semeiam
via `seedOperationsFixtures`/`seedApprovalFixtures`/`seedSignatureFixtures`
dos próprios módulos, agora no tenant `FIXTURE_COPROPERTY_ID` (copropiedade A,
a dos logins demo; `seed/roster.ts`). Antes estavam em `DEV_COPROPERTY_A`,
que não tinha login. Os logins cobrem 12 dos 12 papéis de membership;
`supervisor_seguridad` fica de fora porque `memberships_roles_check`
(migração 0008) não o aceita. Cobertura verificada por
`seed/demo-coverage.test.ts` (sempre) e `seed/demo-coverage.db.test.ts`
(com `DEMO_SEED_DATABASE_URL`, role com BYPASSRLS).

Base já sembrada antes desta mudança mantém as linhas antigas em
`DEV_COPROPERTY_A`; o re-seed adiciona as novas em A (idempotente), não as
move.

## Regra para PR novo

PR que cria/altera tabela, tela ou fluxo de módulo atualiza o seed do
módulo (`apps/api/src/db/seed/modules/`, registro em `seed/index.ts`) no
mesmo PR: dados es-CO, IDs estáveis, idempotente, sem credencial real
(AGENTS.md). Cobertura hoje é parcial por módulo — módulo sem seed demo é
lacuna registrada na auditoria de módulos, não estado aceitável silencioso.

## Inventário módulo × tabela × seed (temático 12, auditoria A-07, 2026-12-12)

Método: `pgTable` em `apps/api/src/db/schema.ts` (106 tabelas na main
`6477b4cf`, journal 0113) × `insert(<tabela>)` nos 14 arquivos de
`seed/modules/` + fixtures operations/governance. Resultado cru:
**35/106 tabelas com insert direto no seed** (+ `management_companies` e
`coproperties` via owner helpers = 37/106), 16 steps em `SEED_STEPS`
(14 módulos + operations + governance). A auditoria A-07 media 10 steps
para 87 tabelas; o backfill avançou (attendance, patrimonio, seguros,
fiscal, proveedores, polls, plataforma, intranet) mas a regra do
AGENTS.md segue violada nos módulos abaixo.

Com seed direto: approval, approval_vote, asset_activity, assets,
coefficient_value, coefficient_version, common_area, contracts,
fiscal_emission_number, fiscal_numbering_range,
insurance_claim, insurance_policy, insurance_risk_item, intranet_event,
intranet_post, memberships, obligation, parcel, person,
oncall_contact, oncall_contact_audit, payment_intents,
platform_role_grant, poll, poll_option, pqrs, reservation, sac_ticket,
security_incident, space_node, staff_members, staff_role_catalog,
staff_teams, time_entries, unit, unit_membership, vendors, visitor_log,
work_task, work_task_event.

Sem insert direto (66 após o lote 12.1; agrupado por dono/lote de backfill, P0 primeiro):

| Lote | Tabelas | Dono C | Nota |
|---|---|---|---|
| 12.1 dinheiro/portaria P0 | ~~payment_intents, coefficient_version, coefficient_value, oncall_contact, oncall_contact_audit~~ feitos (`seed/modules/cartera-porteria.ts`, coeficiente fecha 100, Ley 675); resta announcement | Banco de Dados | announcement semeado na entrega M6 comunicações (branch local, push aguardando aprovação nova); não duplicar aqui |
| 12.2 documentos M16 | document_folder, document_asset, document_version, document_publication, document_access_log, document_signature_request, document_approval_use, document_download_grant | Segurança | liberado: #761 mergeado e matriz M16 fecha 63/63; próximo lote |
| 12.3 governança/auditoria | audit_log, audit_log_head, access_audit_log, approval_consumption, jurisdiction_rule, membership_invitation | Segurança | audit_log seed só via fluxo real, nunca forjado |
| 12.4 marketplace/licitação | vendor_accounts, vendor_invitations, vendor_bids, bid_openings, bid_opening_index, bid_opening_approvals, vendor_bid_integrity_alerts, vendor_bid_seal_keys | Integrações/API | M43 sobre cerrado demo |
| 12.5 operação/campo | staff_assignments, staff_change_log, poll_vote, poll_ballot, intranet_post_audit, intranet_event_rsvp, asset_work_link, asset_document_link, asset_decommission_approval_use, insurance_policy_asset, insurance_policy_alert, insurance_claim_document, insurance_claim_payment, insurance_approval_use | Banco de Dados | completar módulos já semeados |
| 12.6 fraude/analytics | fraud_assessment, fraud_hold, fraud_audit_event, fraud_council_consumption, analytics_metric_def, analytics_fact_daily, analytics_metric_latest, analytics_applied_event, analytics_coverage, analytics_projector_dlq | Banco de Dados | M53/M75; hold demo com devido processo |
| 12.7 canais/edge | push_subscription, processed_event, event_store, recording_consent, walkie_channel, walkie_channel_member, security_alert, edge_device, camera, edge_event, edge_announce, wifi_credential, wifi_event_credential, wifi_nas_device, wompi_webhook_events, unit_kind, coproperty_management | Integrações/API | M65/M70/M71/M73/M74; sem credencial/telefone real |

Matriz de partes do seed demo: residente demo (vê dado es-CO fictício,
contesta via SAC), administradora demo A/B e consejo (login por persona
em `docs/demo/`), FDE (roteiro de demonstração), Banco de Dados C (dono
do inventário e dos lotes), plataforma (CI `demo-seed` roda 2× e prova
idempotência; seed recusa production). Nenhuma parte paga: seed é dado
fictício, sem credencial real e sem pagamento (D20 não se aplica a dado
demo; nenhum dado de terceiro real entra).

Aceite de cada lote: arquivo em `seed/modules/` registrado em
`SEED_STEPS`, IDs estáveis, idempotente (CI 2×), es-CO, teste
cross-tenant do módulo verde e esta tabela atualizada no mesmo PR.
Registro liberado: #796 mergeado deixou `seed/index.ts` livre; lote 12.1
registrado como step `cartera-porteria` (42/106 no inventário base:
37 + 5 tabelas; `announcement` entra com a entrega M6). Arquivo quente:
um lote por PR, branch fresca da main e merge imediato no verde.
