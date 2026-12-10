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
| 0059 | 1798002200000 | próximo livre | — |

Ordem de merge: 0052 (#189) primeiro, depois 0053, 0054, 0055, 0056, 0057 e 0058, cada um só depois do anterior estar na `main`. Quem merge primeiro leva o número; as demais rebaseiam e regeneram o snapshot.
