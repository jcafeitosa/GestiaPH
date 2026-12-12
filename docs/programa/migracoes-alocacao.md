---
title: Alocação de números e `when` das migrações
status: superseded
locale: pt-BR
last_updated: 2026-12-10
owner: CTO
---

# Alocação de migrações

> **Superseded (2026-12-12):** a fila viva e as regras vigentes moram em
> [docs/engineering/banco-de-dados/fila-migrations.md](../engineering/banco-de-dados/fila-migrations.md)
> e [README de banco](../engineering/banco-de-dados/README.md). A tabela
> abaixo (0084–0131) não corresponde ao que mergeou e não aloca nada.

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
| 1 | 0084 | 1798002200000 | P0 vínculo administradora↔copropiedad (FORCE RLS, trigger). **Na main (4a8581a).** | F1, #241 — feito |
| 2 | 0085 | 1798002300000 | P0 follow-up: memberships, privilégios de coproperties e management_companies | F1, #277 |
| 3 | 0086 | 1798002400000 | pilot lead intake (M61) | plataforma, #240 |
| 4 | 0087 | 1798002500000 | relay do outbox: event_store_pending_tenant e funções | F4, #273 |
| 5 | 0088 | 1798002600000 | unificação de platform_outbox_event | F4 |
| 6 | 0092 | 1798003000000 | M43 portal de fornecedores | F5, #216 (mesclado em 231fe063) |
| 7 | 0090 | 1798002800000 | M7 GRANT UPDATE(status) e EXCLUDE | F2 (primeiro da F2) |
| 8 | 0091 | 1798002900000 | M52 núcleo equipe | F8, #228 |
| 9 | max + 1 no turno | max + 100000 no turno | M16 documentos | F7, #224 (renumera no turno; 0092 é do M43, #216) |
| 10 | 0093 | 1798003100000 | M8 cartera | F3, #195 |
| 11 | 0094 | 1798003200000 | M10 asambleas | F4 |
| 12 | 0095 | 1798003300000 | M44 calendario de obligaciones | F4 |
| 13 | 0096 | 1798003400000 | M34-1 compliance | F4 |
| 14 | 0097 | 1798003500000 | M9 pagos en línea | F3 |
| 15 | 0098 | 1798003600000 | M13 fiscal y contabilidad | F3 |
| 16 | 0099 | 1798003700000 | proxy_power apoderados | F4 (revisão do CTO) |
| 17 | 0100 | 1798003800000 | M7 FK de unidade em reservation (converte reservation.unit_id de text para uuid com FK composta) | F2 |
| 18 | 0101 | 1798003900000 | M11 work_task | F2, #218 |
| 19 | 0102 | 1798004000000 | M3 visits | F2, #219 |
| 20 | 0103 | 1798004100000 | M4 parcel | F2, #220 |
| 21 | 0104 | 1798004200000 | M6 comunicações | F6, #242 |
| 22 | 0105 | 1798004300000 | M18 mudanças e censo | F6, #243 |
| 23 | 0106 | 1798004400000 | M19 IA e canais | F6, #244 |
| 24 | 0107 | 1798004500000 | CHECKs de papéis em memberships e convites | F1 |
| 25 | 0108 | 1798004600000 | M42 núcleo | F8, #348 |
| 26 | 0109 | 1798004700000 | ONB-1 criação de tenant | plataforma, #276 |
| 27 | 0110 | 1798004800000 | ONB-2 aceite DPA | plataforma |
| 28 | 0111 | 1798004900000 | ONB-5 estados failed e cancelled | plataforma |
| 29 | 0112 | 1798005000000 | vínculo e convite no nível da administradora | plataforma com F1 |
| 30 | 0113 | 1798005100000 | M5 PQRS | F2, #231 |
| 31 | 0114 | 1798005200000 | M72 trabajadores | F2, #247 |
| 32 | 0115 | 1798005300000 | M33 SAC | F2, #233 |
| 33 | 0116 | 1798005400000 | M25 convivencia | F2, #232 |
| 34 | 0117 | 1798005500000 | M23 patrimonio | F7 |
| 35 | 0118 | 1798005600000 | M26 seguros | F7 |
| 36 | 0119 | 1798005700000 | M53 anti-fraude | F7 |
| 37 | 0120 | 1798005800000 | M48 OCR facturas | F7 |
| 38 | 0121 | 1798005900000 | M37 observabilidad | F7 |
| 39 | 0122 | 1798006000000 | M38 Google Workspace | F7 |
| 40 | 0123 | 1798006100000 | edge_announce (enrolamento zero-touch) | vídeo de segurança, #251 |
| 41 | 0124 | 1798006200000 | M75 núcleo analytics_* | M75 |
| 42 | 0125 | 1798006300000 | M75 forecast e regras de alerta | M75 |
| 43 | 0126 | 1798006400000 | M69 eventos da intranet (fatia de eventos) | intranet, #281 (fatia 2) |
| 44 | 0127 | 1798006500000 | M69 documentos da intranet | intranet (fatia 3) |
| 45 | 0128 | 1798006600000 | M69 cursos da intranet | intranet (fatia 4) |
| 46 | 0129 | 1798006700000 | M69 clasificados da intranet | intranet (fatia 5) |
| 47 | 0130 | 1798006800000 | M70 Wi-Fi, credenciais de evento (wifi_event_credential, PR #284; hoje 0085, CI verde) | Wi-Fi, #284 |
| — | 0131 | 1798006900000 | próximo livre | — |

Estado (2026-12-11, 03:20Z): a `main` tem 0083 (M69, `when` 1798002100000) e 0084 (#241, `when` 1798002200000). Os números da fila acima são os alvos a partir daí. Cada número real é confirmado no turno (máximo da `main` + 1, `when` = máximo + 100000), não antes.

Estado (2026-12-11, 05:15Z): a main tem 0085 a 0089 (#277, #284, #251 edge_announce 0087, #205 M7 0088 GRANT e 0089 FK). Ordem atual: #240 (plataforma, 0090) → #273 (F4, renumera no turno) → #216 (M43, F5, renumera no turno). O item 6 não tem número fixo; o número é o máximo da main + 1 no turno.

Estado (2026-12-11, 03:50Z): #277 mergeado como 0085 (`when` 1798002300000). Turno atual: #284 Wi-Fi (item 47, alvo 0086, `when` 1798002400000). Depois dele: #240 plataforma (0087), e o resto na ordem da tabela.

Prioridade: o primeiro PR pronto (CI verde e revisões OK) pega o turno, na ordem da tabela quando empatam. Quem ficar para trás renumera no turno dele. A F2 entra no item 7 (M7 GRANT) quando chegar a sua vez, depois de #277, #240, #273, a unificação do outbox e M43 (F5).

## Primitiva compartilhada: relay do outbox

O `event_store` e o `appendEvents` já existem (`apps/api/src/events/event-store.ts`, ADR-024); a coluna `published_at` e o índice de não publicados também. Falta o relay que entrega os eventos. Ele vive em `apps/api/src/events/outbox-relay.ts`, com registro de handlers por prefixo de tipo de evento, e é construído pela frente F4. As demais frentes só registram handlers; nenhuma cria outro relay nem tabela de outbox própria. Não exige migração.

## Fila serial (decisão do CEO, 2026-12-10)

Só o próximo da fila pode mergear PR com migração. O CTO anuncia o turno; o dono faz o merge da `main`, pega o número e o `when` do momento, regenera o snapshot, passa o CI e mergeia. Os demais esperam e não renumeram. Se o dono do turno não mergear em 30 minutos, o turno passa ao seguinte e ele volta ao fim da fila.

## Números provisórios em PR (2026-12-11)

Estes números são reservas de trabalho, não alocação. No turno de cada PR, o número é renumerado para max(main) + 1 e when = max + 100000.

| PR | Migração provisória | Dono | Situação |
|----|---------------------|------|----------|
| #505 | 0093 (idx 93, when 1798003100000) | F4, M36 consumo de aprovação | Draft, aguarda turno depois de M6, M18 e M19 |
| #276 | 0094 (when 1798002500000, provisório) | plataforma, ONB-1 | Renumera no turno; check-journal falha de propósito até lá |

Linhas 10 e 11 da tabela acima (M8 e M10 com 0093 e 0094) colidem com esses provisórios. Quem chegar primeiro à vez renumera no turno.

## Regra da fila (2026-12-11, vigente)

- Thread dona mescla a main no próprio branch, sem rebase e sem force-push, e renumera a migração para max(main)+1 com `when = max + 100000`, quando o PR estiver pronto (CI verde no head final e pareceres do crítico e do QA no PR).
- O CTO mergeia o primeiro PR pronto. Não há ordem nominal fixa: vale o primeiro pronto.
- Número provisório em PR é reserva de trabalho, não alocação. Um PR que ficar atrás renumera no próprio turno.
- Snapshot Drizzle: a migração gerada por drizzle-kit precisa encadear no último snapshot da main. Migrações SQL escritas à mão (plataforma) não têm snapshot e não precisam dele; `db:check-snapshots` e a drift guard passam sem ele.
- Segurança: PR que toca RLS, GUC ou função SECURITY DEFINER precisa do parecer do CISO, além de crítico e QA, antes do merge.
