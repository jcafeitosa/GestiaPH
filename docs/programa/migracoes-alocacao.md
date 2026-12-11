---
title: Alocação de números e `when` das migrações
status: accepted
locale: pt-BR
last_updated: 2026-12-10
owner: CTO
---

# Alocação de migrações

Único ponto de alocação de número de migração do GestiaPH. Quem precisa de migração pede ao CTO; ninguém escolhe número sozinho.

## Regras (revisadas em 2026-12-10, 23:10Z)

O Drizzle aplica só as migrações cujo `when` é maior que o da última aplicada, e o `db:check-journal` exige `when` crescente na ordem do `idx`. Por isso **número e `when` seguem a ordem de merge, nunca a ordem de reserva**.

1. Esta tabela é a **fila única de merge**. A coluna "Número alvo" é indicativa: o dono só renomeia quando o CTO avisar que chegou a vez dele.
2. No turno: merge da `main` no PR, número = próximo livre depois do maior `idx` da `main`, `when` = maior `when` da `main` + 100000, snapshot regenerado com o `prevId` do snapshot mais recente, `bun run db:check-journal` verde, e merge. Uma migração por vez.
3. Nada de número abaixo do maior `idx` da `main`. Se um PR ficar para trás e outro entrar na frente, o que ficou renumera no turno dele.
4. Fila na `main` hoje: 0052 (Wi-Fi), 0053 (M17), 0081 (#234), 0082 (#237). Maior `idx` 82, maior `when` 1798001700000.
5. Número em PR draft é provisório. Reserva sem PR aberto em 3 dias é liberada.
6. Guard no CI: `db:check-journal` (ordem de `when` por `idx`) e, em runtime, `migrate.ts` falha se alguma entrada do journal não estiver aplicada no banco (migração pulada).

## Fila de merge (número alvo e `when` alvo)

| # | Número alvo | `when` alvo | Migração | Dono / PR |
| --- | --- | --- | --- | --- |
| 1 | 0083 | 1798001800000 | P0 vínculo administradora↔copropiedad (policy, trigger, FORCE RLS) | F1, #241 (hoje 0074) |
| 2 | 0084 | 1798001900000 | P0 follow-up: memberships, privilégios de coproperties e management_companies | F1, #277 (hoje 0092) |
| 3 | 0085 | 1798002000000 | pilot lead intake (M61) | plataforma, #240 (hoje 0083) |
| 4 | 0086 | 1798002100000 | relay do outbox: event_store_pending_tenant e funções | F4, #273 (hoje 0072) |
| 5 | 0087 | 1798002200000 | unificação de platform_outbox_event | F4 (hoje 0073) |
| 6 | 0088 | 1798002300000 | M43 portal de fornecedores | F5, #216 (hoje 0054) |
| 7 | 0089 | 1798002400000 | M7 GRANT UPDATE(status) e EXCLUDE | F2 (hoje 0055) |
| 8 | 0090 | 1798002500000 | M52 núcleo | F8, #228 (hoje 0056) |
| 9 | 0091 | 1798002600000 | M16 | F7, #224 (hoje 0057) |
| 10 | 0092 | 1798002700000 | M8 | F3 (hoje 0058) |
| 11 | 0093 | 1798002800000 | M10 | F4 (hoje 0059) |
| 12 | 0094 | 1798002900000 | M44 | F4 (hoje 0060) |
| 13 | 0095 | 1798003000000 | M34-1 | F4 (hoje 0061) |
| 14 | 0096 | 1798003100000 | M9 | F3 (hoje 0062) |
| 15 | 0097 | 1798003200000 | M13 | F3 (hoje 0063) |
| 16 | 0098 | 1798003300000 | proxy_power | F4 (hoje 0064) |
| 17 | 0099 | 1798003400000 | M7 FK de unit | F2 (hoje 0065) |
| 18 | 0100 | 1798003500000 | M11 | F2, #218 (hoje 0066) |
| 19 | 0101 | 1798003600000 | M3 | F2, #219 (hoje 0067) |
| 20 | 0102 | 1798003700000 | M4 | F2, #220 (hoje 0068) |
| 21 | 0103 | 1798003800000 | M6 comunicações | F6, #242 (hoje 0069) |
| 22 | 0104 | 1798003900000 | M18 mudanças e censo | F6, #243 (hoje 0070) |
| 23 | 0105 | 1798004000000 | M19 IA e canais | F6, #244 (hoje 0071) |
| 24 | 0106 | 1798004100000 | CHECKs de papéis em memberships e convites (supervisor_seguridad, sac_agent, helpdesk_admin, legal_external, legal_ops_l1, miembro_comite_convivencia, presidente_comite_convivencia) | F1 (hoje 0084) |
| 25 | 0107 | 1798004200000 | M42 núcleo | F8 (hoje 0093) |
| 26 | 0108 | 1798004300000 | ONB-1 criação de tenant | plataforma, #276 (hoje 0094) |
| 27 | 0109 | 1798004400000 | ONB-2 aceite DPA | plataforma (hoje 0095) |
| 28 | 0110 | 1798004500000 | ONB-5 estados failed e cancelled | plataforma (hoje 0096) |
| 29 | 0111 | 1798004600000 | vínculo e convite no nível da administradora | plataforma com F1 (hoje 0097) |
| 30 | 0112 | 1798004700000 | M5 PQRS | F2, #231 (hoje 0085) |
| 31 | 0113 | 1798004800000 | M72 trabajadores | F2, #247 (hoje 0086) |
| 32 | 0114 | 1798004900000 | M33 SAC | F2, #233 (hoje 0087) |
| 33 | 0115 | 1798005000000 | M25 convivencia | F2, #232 (hoje 0088) |
| 34 | 0116 | 1798005100000 | M23 patrimonio | F7 (hoje 0075) |
| 35 | 0117 | 1798005200000 | M26 seguros | F7 (hoje 0076) |
| 36 | 0118 | 1798005300000 | M53 anti-fraude | F7 (hoje 0077) |
| 37 | 0119 | 1798005400000 | M48 OCR facturas | F7 (hoje 0078) |
| 38 | 0120 | 1798005500000 | M37 observabilidad | F7 (hoje 0079) |
| 39 | 0121 | 1798005600000 | M38 Google Workspace | F7 (hoje 0080) |
| 40 | 0122 | 1798005700000 | edge_announce (enrolamento zero-touch) | vídeo de segurança, #251 (hoje 0089) |
| 41 | 0123 | 1798005800000 | M75 núcleo analytics_* | M75 (hoje 0090) |
| 42 | 0124 | 1798005900000 | M75 forecast e regras de alerta | M75 (hoje 0091) |
| 43 | 0125 | 1798006000000 | M69 intranet del residente | intranet, #281 |
| 44 | 0126 | 1798006100000 | próximo livre | — |

Prioridade: os itens 1 a 5 (P0 de RLS, lead de piloto e relay) vão primeiro. Fora isso, quem estiver verde primeiro entra, e quem ficar para trás renumera no turno. M17 (0053), 0081 e 0082 já estão na `main`; M17 usa `when` 1798001550000 entre 0052 e 0081 (só vale em bancos que ainda não aplicaram a 0081; bancos que aplicaram são cobertos pelo guard de runtime do item 6 das regras).

A fila é checada pelo job `migration-queue` do CI (`bun run --cwd apps/api db:check-queue`), no PR e no merge queue, contra a base. Ele falha se uma entrada nova do `_journal.json` não ocupar o próximo `idx` consecutivo, se o `when` não crescer acima da base, se o prefixo `NNNN` não bater com o `idx`, se o `.sql` correspondente faltar, ou se uma entrada já existente na base foi alterada ou removida. Se o job falhar, renumere no seu turno da fila, não antes.

## Primitiva compartilhada: relay do outbox

O `event_store` e o `appendEvents` já existem (`apps/api/src/events/event-store.ts`, ADR-024); a coluna `published_at` e o índice de não publicados também. Falta o relay que entrega os eventos. Ele vive em `apps/api/src/events/outbox-relay.ts`, com registro de handlers por prefixo de tipo de evento, e é construído pela frente F4. As demais frentes só registram handlers; nenhuma cria outro relay nem tabela de outbox própria. Não exige migração.

## Fila serial (decisão do CEO, 2026-12-10)

Só o próximo da fila pode mergear PR com migração. O CTO anuncia o turno; o dono faz o merge da `main`, pega o número e o `when` do momento, regenera o snapshot, passa o CI e mergeia. Os demais esperam e não renumeram. Se o dono do turno não mergear em 30 minutos, o turno passa ao seguinte e ele volta ao fim da fila.
