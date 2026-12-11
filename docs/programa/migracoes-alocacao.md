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
| 0085 | 1798002300000 | M43 fornecedores e marketplace (thread F5), merged-order 0085 (antes reservado como 0054 e depois como 0089; renumerado para o próximo `idx` livre após o máximo da `main`, 0084) | mergeado na ordem 0085 |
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
| 0069 | 1798003200000 | próximo livre | — |

Ordem de merge: 0052 (#189) primeiro, depois 0053, 0085 (M43, já na ordem de merge; o 0054 ficou livre), 0055, 0056, 0057, 0058, 0059, 0060, 0061, 0062, 0063, 0064, 0065, 0066, 0067 e 0068, cada um só depois do anterior estar na `main`. Quem merge primeiro leva o número; as demais rebaseiam e regeneram o snapshot.

A fila é checada pelo job `migration-queue` do CI (`bun run --cwd apps/api db:check-queue`), no PR e no merge queue, contra a base. Ele falha se uma entrada nova do `_journal.json` não ocupar o próximo `idx` consecutivo, se o `when` não crescer acima da base, se o prefixo `NNNN` não bater com o `idx`, se o `.sql` correspondente faltar, ou se uma entrada já existente na base foi alterada ou removida. Se o job falhar, renumere no seu turno da fila, não antes.

## Primitiva compartilhada: relay do outbox

O `event_store` e o `appendEvents` já existem (`apps/api/src/events/event-store.ts`, ADR-024); a coluna `published_at` e o índice de não publicados também. Falta o relay que entrega os eventos. Ele vive em `apps/api/src/events/outbox-relay.ts`, com registro de handlers por prefixo de tipo de evento, e é construído pela frente F4. As demais frentes só registram handlers; nenhuma cria outro relay nem tabela de outbox própria. Não exige migração.
