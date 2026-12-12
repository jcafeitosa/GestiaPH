---
title: Pedido de reavaliação do gate G-TENANT
status: draft
locale: pt-BR
last_updated: 2026-12-10
owner: CEO
---

# Pedido de reavaliação do G-TENANT — 2026-12-10

**Para:** CEO. **De:** time de engenharia (agentes). **A decisão é sua**: este documento reúne a evidência. **Decisão do CEO em 2026-12-10: opção B (`en progreso`)**, registrada em [respostas-ceo-onda1-2026-12-10.md](respostas-ceo-onda1-2026-12-10.md) e no registro de gates.

## 1. Pergunta

Qual é o estado canônico do **G-TENANT**?

| Opção | Significado |
| --- | --- |
| **A. Manter `abierto`** | Estado de [decisoes-autonomas.md](gates/decisoes-autonomas.md) hoje. O motivo registrado lá ("faltam prefixo Redis/MQTT, cobertura de todas as tabelas de domínio e CI verde comprovada") está desatualizado em dois dos três pontos (seção 3). |
| **B. `en progreso`** | Proposta do CTO em [cluster-plataforma.md](gates/cluster-plataforma.md) (seção "Rodada 1"). É a opção que a evidência abaixo sustenta. |
| **C. `cumplido`** | A regra do programa reserva `cumplido` a "critério GO cumprido com prova operativa" (decisoes-autonomas.md). Exigiria fechar os itens 2, 4 e 5 da seção 3 ou redefinir o critério. |

Uma decisão sua fecha duas decisões pendentes de uma vez: **M1 D-1** e **M2 D-1** (ambas pedem o estado canônico).

## 2. O que mudar se você decidir

Hoje o estado aparece com valores diferentes em várias linhas (`critico-consolidado.md` l.21, l.80, l.109, l.127, l.327; `gates/README.md` l.28; `decisoes-autonomas.md` l.19). Decidida a opção, a atualização cobre essas linhas e as specs M1 e M2. **Não fiz nenhuma dessas edições.**

**O que a decisão não faz:** mudar para `en progreso` não libera sozinho nenhum módulo. 45 dos 52 módulos citam o G-TENANT como bloqueio, e a liberação de cada um depende também das decisões `D-n` e dos demais gates da própria spec. O ganho é acabar com a contradição entre linhas e fechar M1 D-1 e M2 D-1.

## 3. Critério de saída, item a item

O critério vem de [cluster-plataforma.md](gates/cluster-plataforma.md) (seção "G-TENANT", "Falta para cumprido"). Verificado em 2026-12-10, sobre a `main` (PR #53) e o PR #54.

| # | Critério | Estado | Evidência |
| --- | --- | --- | --- |
| 1 | RLS em todas as tabelas de domínio com `coproperty_id` | **Atendido** | 21 de 21 tabelas com RLS ativo e ao menos uma policy (consulta ao catálogo do Postgres); teste de inventário em `apps/api/src/tenant/rls-inventory.test.ts` (PR #54), que falha se uma tabela nova ficar sem RLS ou sem policy |
| 2 | Transação por request com `SET LOCAL` | **Parcial** | `withTenantRequest` (`apps/api/src/tenant/request-tx.ts:19`) abre uma transação por request, mas só o `GET /v1/tenant/ping` o usa (`routes.ts:169`). Os outros 29 pontos usam `withTenantContext` (`rls.ts`), que também define o contexto com `SET LOCAL`, mas numa transação própria por chamada. O isolamento é por transação; "uma transação por request" não é universal |
| 3 | Jobs e workers com conexão dedicada ou papel por tenant | **Não se aplica hoje** | Não há jobs nem workers em segundo plano no código (o relay do `event_store` só aparece em comentário, `schema.ts:370`). Passa a ser exigência quando o primeiro worker entrar |
| 4 | Prefixo de tenant em Redis e MQTT | **Parcial** | MQTT: ACL `gestiaph/<uuid>/#` gerada por `infra/mqtt/provision-agent.sh`, acesso anônimo recusado (teste `mqtt-isolation.test.ts`, 10 de 10 contra o broker de dev). **Faltam** TLS (`mosquitto.conf` só tem `listener 1883` em texto puro) e teste cross-tenant ao vivo. Redis: o código não o usa |
| 5 | Teste de vazamento com 2 usuários e 2 `coproperty_id` cobrindo as tabelas | **Parcial** | Confirmado para as 9 tabelas de operações (`tenant-isolation.test.ts`) e para aprovações (`approval-store.test.ts`). Leitura sem contexto retorna 0 linhas nas 21 (`rls-inventory.test.ts`). **Não verifiquei** teste A→B explícito para as tabelas de M1, M2 e `event_store` |
| 6 | `tenant-rls` é merge blocker | **Atendido** | A proteção de `main` exige o check "Tenant RLS (Postgres)" (consulta à API do GitHub em 2026-12-10); o job passou nos PRs #49, #52, #53 e #54 |
| 7 | Remover o arquivo órfão `0001_tenant_rls_skeleton.sql` | **Atendido** | Removido no commit `602c6c5` |

Critérios "pronto para desenvolver" do mesmo dossiê: (a) toda tabela com `coproperty_id` tem RLS e policy: **atendido**; (b) escrita sem contexto falha: **parcial** (há policies com `WITH CHECK`, mas só algumas tabelas têm teste); (c) leitura de outro tenant retorna 0 linhas: **atendido para operações e aprovações**; (d) job sem contexto falha fechado: **atendido para leitura**, escrita não testada.

## 4. Riscos que continuam abertos

1. **O RLS não está em modo `FORCE`.** O papel dono do banco ignora o RLS, e o isolamento depende de cada consulta passar por `withTenantContext`/`withTenantRequest`. Acesso direto ao `db` em tabela de tenant ignoraria o isolamento. A guarda estática do PR #54 não achou nenhum fora de 3 usos legítimos documentados, mas é uma **heurística por regex**: não pega alias de import, cliente vindo de outro módulo nem SQL em string.
2. **A correção das policies não é testada**, só a existência. Uma policy `USING (true)` passaria no inventário.
3. **Console SAC-L0:** a fonte registra o risco de o console L0 ver metadados de clientes sem RLS nem auditoria (`critico-revisao-m32-m34.md:23`, citado em `cluster-plataforma.md` C10). **Não verifiquei** o estado atual, e ele impede o G-PLATFORM-ADMIN de avançar antes do G-TENANT.
4. **Sem staging:** o G-STAGING continua aberto, então o isolamento só é testado em CI, não num ambiente nomeado.

## 5. Avaliação do time (opinião, não decisão)

- A evidência **sustenta a opção B (`en progreso`)**. Dos 7 itens, 3 estão atendidos, 3 parciais e 1 não se aplica.
- A opção C exigiria, no mínimo, fechar os itens 2 e 5 (testes e padrão de transação) e o 4 (TLS e teste de MQTT ao vivo), ou que você **redefina o critério** (por exemplo, Redis como condição futura, com gatilho no primeiro uso). Redefinir critério de gate é decisão sua e não deve parecer um detalhe técnico.
- Um planejador (agente Opus) sugeriu `cumplido` com Redis redefinido. Discordo por ora: com os itens 2, 4 e 5 parciais, a regra do programa para `cumplido` ("prova operativa") não está cumprida.

## 6. Como fechar os itens restantes (trabalho sem decisão sua)

| Item | O que falta |
| --- | --- |
| 5 | Teste A→B explícito nas tabelas de M1, M2 e `event_store`; teste de escrita fora do tenant (`WITH CHECK`) em todas |
| 2 | Decidir se "uma transação por request" é requisito, e migrar os 29 pontos ou ajustar o critério |
| 4 | Job de CI com Mosquitto (`.github/` é do CODEOWNERS), teste cross-tenant ao vivo e TLS |
| risco 1 | Avaliar `FORCE ROW LEVEL SECURITY` nas tabelas de domínio e o impacto em migrations e seeds |
