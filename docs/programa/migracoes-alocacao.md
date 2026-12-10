---
title: Alocação de números e `when` das migrações
status: accepted
locale: pt-BR
last_updated: 2026-12-10
owner: CTO
---

# Alocação de migrações

Único ponto de alocação de número de migração do GestiaPH. Quem precisa de migração pede ao CTO; ninguém escolhe número sozinho.

## Regras

0. Regra rápida (2026-12-10): a frente pode abrir o PR draft já com o arquivo de migração no número reservado. Só o rebase sobre a `main` e a regeneração do snapshot ficam para a hora do merge, um por vez, na ordem da fila.

1. Uma migração por vez no `main`. Antes do merge, rebase na `main` e regenerar o snapshot do drizzle (o drift guard exige).
2. `when` cresce de 100000 em 100000 a partir de 1798001000000 (0047).
3. Número reservado aqui vale até o PR ser mergeado ou fechado. Reserva sem PR aberto em 3 dias é liberada.
4. Renumerar só quando houver colisão real, e avisar a thread dona.

## Estado em 2026-12-10

| Número | `when` | Ocupação | Situação |
| --- | --- | --- | --- |
| 0047 | 1798001000000 | wifi_credential | na `main` |
| 0048 | — | não usado | — |
| 0049 | 1798001200000 | platform_sales_proposals | na `main` |
| 0050 | 1798001300000 | push_subscription | na `main` |
| 0051 | 1798001400000 | edge_device_registry (Frigate) | na `main` |
| 0052 | 1798001500000 | wifi_nas_device (PR #189, wifi slice 2b) | reservado, PR aberto |
| 0053 | 1798001600000 | M17 encuestas (thread F6) | reservado, primeiro da fila |
| 0054 | 1798001700000 | M43 fornecedores e marketplace (thread F5) | reservado |
| 0055 | 1798001800000 | M7 reservas (thread F2, espera o modelo de unidade do M1) | reservado |
| 0056 | 1798001900000 | M52 núcleo equipe (thread F8) | reservado |
| 0057 | 1798002000000 | M16 documentos (thread F7) | reservado |
| 0058 | 1798002100000 | M8 cartera (thread F3, PR #195) | reservado |
| 0059 | 1798002200000 | M10 asambleas (thread F4; sem criar `jurisdiction_rule`, que já existe) | reservado |
| 0060 | 1798002300000 | M44 calendario de obligaciones (thread F4) | reservado |
| 0061 | 1798002400000 | M34-1 compliance (thread F4) | reservado |
| 0062 | 1798002500000 | M9 pagos en línea (thread F3) | reservado |
| 0063 | 1798002600000 | M13 fiscal y contabilidad (thread F3) | reservado |
| 0064 | 1798002700000 | proxy_power apoderados (thread F4, dentro de M1/M2; revisão do CTO) | reservado |
| 0065 | 1798002800000 | M7 FK de unidade em reservation (thread F2, após a 0055) | reservado |
| 0066 | 1798002900000 | M11 work_task: colunas, GRANT INSERT e índice único parcial (thread F2) | reservado |
| 0067 | 1798003000000 | M3 visits, visit_events, códigos de uso único, GRANT visitor_log (thread F2) | reservado |
| 0068 | 1798003100000 | M4 parcel completo e tabelas auxiliares (thread F2) | reservado |
| 0069 | 1798003200000 | M6 comunicações | F6 |
| 0070 | 1798003300000 | M18 mudanças e censo | F6 |
| 0071 | 1798003400000 | M19 IA e canais | F6 |
| 0072 | 1798003500000 | papel `gestiaph_relay` + policy cross-tenant do relay do outbox | F4 |
| 0073 | 1798003600000 | unificação de `platform_outbox_event` (seq, published_at) | F4 |
| 0074 | 1798003700000 | P0 vínculo administradora↔copropiedad: policy de `coproperty_management` + FORCE RLS em `coproperties` e `management_companies` (prioridade máxima, pode entrar à frente da fila; a fila vira lacuna legítima) | F1 (CTO) |
| 0075 | 1798003800000 | M23 patrimonio | F7 |
| 0076 | 1798003900000 | M26 seguros | F7 |
| 0077 | 1798004000000 | M53 anti-fraude | F7 |
| 0078 | 1798004100000 | M48 OCR facturas | F7 |
| 0079 | 1798004200000 | M37 observabilidad | F7 |
| 0080 | 1798004300000 | M38 Google Workspace | F7 |
| 0081 | 1798004400000 | PR #234 platform_support_session INSERT guard (era 0069 provisório) | plataforma |
| 0082 | 1798004500000 | PR #237 revoke de grants em tabelas de tenancy (era 0070 provisório) | plataforma |
| 0083 | 1798004600000 | PR #240 pilot lead intake M61 (era 0072 provisório) | plataforma |
| 0084 | 1798004700000 | ampliar CHECKs memberships_roles_check e membership_invitation_roles_check (supervisor_seguridad, sac_agent, helpdesk_admin, legal_external, legal_ops_l1, comité de convivencia) | F1 (CTO), coordena com F2 e F6 |
| 0085 | 1798004800000 | M5 PQRS | F2 |
| 0086 | 1798004900000 | M72 trabajadores por unidad | F2 |
| 0087 | 1798005000000 | M33 SAC | F2 |
| 0088 | 1798005100000 | M25 convivencia | F2 |
| 0089 | 1798005200000 | edge_announce (M71 P2, enrolamento zero-touch; tabela global sem RLS por tenant, acesso só por hash de código) | segurança vídeo |
| 0090 | 1798005300000 | M75 núcleo analytics_* (fatos diários, idempotência, insights, RLS FORCE com política de carteira; depende do #241) | M75 Visión 360 |
| 0091 | 1798005400000 | M75 forecast e regras de alerta | M75 Visión 360 |
| 0092 | 1798005500000 | P0 follow-up do #241: memberships (WITH CHECK por vínculo ACTIVE, UPDATE por coluna), privilégios de coproperties e management_companies, escopo derivado do vínculo | F1 (CTO) |
| 0093 | 1798005600000 | M42 núcleo (ai_runs, tool_calls, agent_mandates, approval_requests, kill_switch) | F8 |
| 0094 | 1798005700000 | ONB-1 função SECURITY DEFINER de criação de tenant (platform_create_tenant_shell + auditoria; era 0090 provisório) | plataforma |
| 0095 | 1798005800000 | ONB-2 aceite do cliente (DPA, versão, IP, hash; append-only) | plataforma |
| 0096 | 1798005900000 | ONB-5 estados failed e cancelled da corrida e do passo | plataforma |
| 0097 | 1798006000000 | vínculo e convite no nível da administradora (tabelas próprias, ver abaixo) | plataforma com F1 |
| 0098 | 1798006100000 | próximo livre | — |

## Ordem de merge e `when`

O número identifica a migração; a ordem de merge manda no `when`. Ao rebasear para o merge, o dono troca o `when` para o maior da main mais 100000 e regenera o snapshot, então um número alto que entra antes de um baixo não faz o Drizzle pular nada (o Drizzle aplica por `when`). Os `when` da tabela são provisórios.

Prioridade de merge, nesta ordem: 0052 (#189), 0074 (P0 de RLS, #241), 0081 (#234), 0082 (#237), 0083 (#240); depois a fila por número. Quem tinha número provisório diferente (#234, #237, #240) renomeia para os acima.

Ordem de merge: 0052 (#189) primeiro, depois 0053, 0054, 0055, 0056, 0057, 0058, 0059, 0060, 0061, 0062, 0063, 0064, 0065, 0066, 0067 e 0068, cada um só depois do anterior estar na `main`. Quem merge primeiro leva o número; as demais rebaseiam e regeneram o snapshot.

## Primitiva compartilhada: relay do outbox

O `event_store` e o `appendEvents` já existem (`apps/api/src/events/event-store.ts`, ADR-024); a coluna `published_at` e o índice de não publicados também. Falta o relay que entrega os eventos. Ele vive em `apps/api/src/events/outbox-relay.ts`, com registro de handlers por prefixo de tipo de evento, e é construído pela frente F4. As demais frentes só registram handlers; nenhuma cria outro relay nem tabela de outbox própria. Não exige migração.
