---
title: ADR-024 — Event store em PostgreSQL (fonte de verdade de eventos, outbox de ADR-020)
status: accepted
decision_date: 2026-12-10
decided_by: System Designer GestiaPH (alinhado a ADR-020, aceite CTO 2026-12-14)
locale: pt-BR
---

# ADR-024: Event store em PostgreSQL

## Contexto

- O produto precisa de histórico append-only e rastreável para: trilha de acesso (M2 §5), publicação imutável de coeficientes (M1 RN-3), decisões de assembleia (M10) e fatos que disparam comunicações (ADR-020).
- ADR-020 (`accepted`, aceite CTO 2026-12-14) já fixa: Postgres é a fonte de verdade; cada mudança de estado grava uma linha de evento na mesma transação; o relay publica no JetStream e marca `published_at` por linha.
- Toda tabela tenant tem `coproperty_id` e RLS (ADR-001). Um event store fora do Postgres ficaria sem RLS e sem transação atômica com o estado de domínio.
- Decisão do time: usar event store. Esta ADR define qual.

## Decisão

1. **Event store = tabela `event_store` no PostgreSQL**, append-only, na mesma transação do estado de domínio.
2. **Concorrência otimista por stream.** `(coproperty_id, stream_id, stream_version)` é único. `appendEvents` recebe `expected_version`; divergência lança `StreamVersionConflictError` e reverte a transação.
3. **Imutabilidade no banco.** Trigger bloqueia `DELETE` e `UPDATE` de qualquer coluna, exceto `published_at` (usado pelo relay do ADR-020). `gestiaph_app` recebe só `SELECT`, `INSERT` e `UPDATE(published_at)`.
4. **RLS** por `coproperty_id`, mesmo padrão das tabelas tenant (`current_setting('app.coproperty_id')`).
5. **Envelope** alinhado a ADR-020: `event_id` (UUIDv7), `type` no formato `<contexto>.<agregado>.<fato>.v<n>`, `coproperty_id`, `country_code`, `occurred_at`, `actor_user_id`, `correlation_id`, `causation_id`, `payload` jsonb.
6. **Uma tabela para store e outbox.** O relay do ADR-020 lê `published_at IS NULL` na mesma `event_store`. Não há tabela `domain_event` separada.
7. **Módulo único:** `apps/api/src/events/event-store.ts`. Nenhum módulo grava SQL de evento diretamente.

## Desvios declarados do ADR-020

- Nenhum desvio. `event_id` UUIDv7 conforme ADR-020 item 2; outbox na mesma tabela `event_store` com `published_at` para o relay do ADR-020; RLS por `coproperty_id` (ADR-001); imutabilidade exceto `published_at`.
- Eventos L1 (`management_company_id`, sem coproperty) **não** estão cobertos por esta tabela. Fica para decisão junto de M2 L1 (`[PENDENTE]`).

## Alternativas consideradas

- **EventStoreDB (Kurrent / Event Store Ltd):** rejeitado para esta fase. Exige servidor próprio com gRPC, backup e operação separados, e não participa da transação do Postgres (dupla escrita ou saga). Licença: ESLv2 (Event Store License v2, source-available, desde v24.10). Uso comercial próprio parece permitido, mas a restrição a serviço oferecido a terceiros precisa de parecer do asesor (`[PENDENTE-ASESOR]`, junto de LF-44). Reabrir se o volume de eventos exigir projeções nativas que o Postgres não atenda.
- **NATS JetStream como event store:** rejeitado como fonte de verdade. Mantido como transporte (ADR-020). Stream não tem RLS nem consulta por tenant com a mesma garantia.
- **Redis Streams:** rejeitado (mesmo motivo de ADR-020).

## Onde o event store é usado (descoberta)

| Uso | Estado | Stream |
| --- | --- | --- |
| Trilha de acesso a dados de persona e painel L0 (M2 §5, `/v1/platform/*`) | Implementação em curso (AuditPlatform) | `access:<user_id>` |
| Publicação de versão de coeficiente (M1-3, RN-3) | Bloqueado por Q-2 | `coefficient:<coproperty_id>` |
| Fatos de assembleia e votação (M10) | Bloqueado por G-LEGAL-ASM | `assembly:<assembly_id>` |
| Fatos de cobrança e pagamento que disparam ADR-020 | Previsto, não implementado | `billing:<unit_id>` |
| Webhook Wompi | Já tem `wompi_webhook_events` (ADR-002). Não migrar nesta fase. | — |

## Consequências

- Positivas: um ponto de escrita de fato, RLS aplicada, imutabilidade no banco, reprocesso seguro por `event_id`.
- Negativas: crescimento da tabela (retenção sem prazo verificado: G-COMMS-RETENCION); relay ainda não existe (ADR-020 pendente).

## Conformidade com ADR-020

| Item ADR-020 | ADR-024 | Conforme |
|---|---|---|
| event_id UUIDv7 (item 2) | UUIDv7, `gen_random_uuid()` v7 | ✓ |
| Outbox transacional na mesma transação (item 1) | `event_store` append-only na mesma transação | ✓ |
| `published_at` por linha do relay (item 3) | Trigger imutável, só `UPDATE(published_at)` permitido | ✓ |
| RLS por `coproperty_id` (item 10) | RLS `coproperty_id = app.coproperty_id` | ✓ |
| Nenhuma tabela `domain_event` separada (item 6) | Uma tabela `event_store` para store e outbox | ✓ |
| Módulo único `apps/api/src/events/event-store.ts` (item 7) | Mesmo módulo, sem SQL direto em outros módulos | ✓ |

## Não decidido

- Retenção e particionamento de `event_store`.
- Eventos L1 (ver desvios).
- Quando o relay for implementado (depende de ADR-020 aceito).
- Estratégia para linhas de teste: `event_store` é imutável e `coproperty_id` é `restrict`, então os testes não apagam suas copropriedades. Cada execução usa UUIDs novos e deixa linhas no banco de dev. Opções: banco de teste descartável por execução, ou schema isolado. Escolher antes de rodar testes em CI com banco compartilhado.

## Atualização 2026-12-10: relay do outbox (migração 0091)

- O relay roda como `gestiaph_app`, sem BYPASSRLS e sem policy cross-tenant. A lista de tenants com evento pendente vem de `event_store_pending_tenant` (só `coproperty_id` e `pending_seq`, sem RLS, exceção aprovada pelo CISO e listada em `apps/api/src/tenant/no-rls-tables.ts`), mantida por triggers `SECURITY DEFINER` em `event_store`. O mark usa `outbox_mark_published(coproperty_id, seqs[])`, que falha fechado fora do contexto do tenant.
- A corrida entre append e mark é tratada por lock advisory por tenant com chave salgada por segredo do dono e `lock_timeout` de 3 s.
- **Follow-up antes de produção multi-tenant (issue #285):** login próprio `gestiaph_relay` (NOSUPERUSER, NOBYPASSRLS) com `EXECUTE` só nas duas funções, e remover o `SELECT` da tabela de pendências do `gestiaph_app`.

## Atualização 2026-12-14: fetch/mark do relay de tenant no login próprio (migração 0145, RF-175 #447)

- A lista já rodava como `gestiaph_relay` desde a 0091, mas o fetch e o mark por tenant ainda rodavam na pool da API como `gestiaph_app` (`withTenantContext` + `SET LOCAL ROLE gestiaph_app`, mark via `outbox_mark_published`). A 0145 completa o login dedicado: `gestiaph_relay` recebe `SELECT` e `UPDATE(published_at)` em `event_store` por duas policies com o mesmo predicado de tenant da isolation normal (`coproperty_id = app.coproperty_id`), e o `TenantScopedOutbox` passa a rodar na conexão do relay (`relayDb`) só com os GUCs de tenant — sem `SET ROLE`, impossível a partir de um login sem membership em `gestiaph_app`.
- Exceção à regra C (policies novas nascem `TO gestiaph_app`) com o mesmo precedente do relay de plataforma (migração 0133, #289): o relay não é sessão de tenant, conecta como o próprio `gestiaph_relay` e não tem contexto de tenant; as policies nomeiam esse login. O predicado de isolamento não muda, o grant de escrita é só a coluna `published_at`, e o trigger `event_store_immutable` continua limitando o update a exatamente uma transição `published_at` NULL → NOT NULL. INSERT/DELETE seguem sem privilégio para o login do relay.
- O mark virou `UPDATE` direto (como `PlatformOutbox.markPublished`); `outbox_mark_published` mantém o `EXECUTE` de `gestiaph_app` para outros chamadores. A manutenção de `event_store_pending_tenant` continua no trigger `SECURITY DEFINER` dentro da transação de mark, agora do relay, com o mesmo GUC de tenant.
