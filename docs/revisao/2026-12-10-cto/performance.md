---
title: Revisão CTO 2026-12-10, performance (relatório completo)
status: draft
locale: pt-BR
last_updated: 2026-12-10
owner: CTO
---

# Revisão de performance — apps/api/src (GestiaPH)

Método: leitura estática do código. Não medi carga real nem rodei EXPLAIN. Referências relativas a apps/api/src, salvo indicação.

## P0

### P0-1. Esgotamento de pool / deadlock: handler dentro de runInRequestTx pede segunda conexão
- tenant/rls.ts:49-51 (runInRequestTx segura 1 conexão do pool durante todo o handler); db/client.ts:28 (max: 10); tenant/guard.ts:38-39 e 62-65 (requireTenantContext chama auth.api.getSession); auth/auth.ts:38-41 (drizzleAdapter(db) usa o pool global, não a tx do request).
- Cada request com runInRequestTx (app.ts:234-236, 255-276, 307-325, 391-395) ocupa uma conexão e dentro dela o getSession abre outra (sessão em DB, cookie cache desligado em guard.ts:64). Com 10 requests simultâneos, as 10 conexões estão presas esperando a 11ª: o pool trava até estourar timeout.
- Correção: abrir a tx só depois de resolver sessão/membership (autenticar antes de runInRequestTx), ou passar o contexto já resolvido; no mínimo elevar o pool e definir connectionTimeout para falhar rápido. Teste de carga com concorrência > max.

### P0-2. Chamada externa LiveKit (egress) sem timeout dentro de transação aberta
- livekit/recording-handlers.ts:137 (egress.startRoomCompositeEgress dentro de withTenantContext, linha 114); também :108 (listParticipants, sem tx mas sem timeout). Ambos criam clientes do SDK sem AbortSignal/timeout.
- Se o LiveKit travar, a conexão do pool fica presa na tx (e, via app.ts:258, também na tx do request). Poucos requests lentos esgotam o pool de 10 e derrubam toda a API.
- Correção: fazer a chamada LiveKit fora da tx (ler consentimentos, fechar tx, chamar egress, abrir tx curta para appendEvents), com timeout (AbortSignal.timeout ~5-10s ou Promise.race) e `idle_in_transaction_session_timeout`/`statement_timeout` no role gestiaph_app.

## P1

### P1-1. Envio de e-mail sem timeout e aguardado na requisição
- auth/email-sender.ts:78-84 (createTransport sem connectionTimeout/greetingTimeout/socketTimeout; defaults do nodemailer são 2 min / 30 s / 10 min); auth/auth.ts:76-83 (sendVerificationEmail com await no sign-up). tenant/invitations.ts envia convite pelo mesmo sender.
- SMTP lento segura o request de cadastro (e a conexão, se estiver numa tx de convite) por minutos. O reset de senha já usa void (auth.ts:54), o padrão correto.
- Correção: definir timeouts curtos (5-10 s) no transport e enviar em background com fila/retry (outbox); nunca enviar e-mail dentro de tx.

### P1-2. N+1 em GET /v1/session/memberships
- tenant/routes.ts:99-117: `for (const m of rows) { await withTenantContext(...select coproperties...) }`.
- Uma transação (BEGIN, SET ROLE, 3 set_config, SELECT, COMMIT) por membership. Usuário com muitas copropriedades paga dezenas de round trips sequenciais.
- Correção: um único select com join memberships x coproperties (ou inArray dos ids) dentro de uma só withUserContext, sem trocar de tenant por linha.

### P1-3. Overhead fixo por request: sessão sem cache + 5-6 statements de contexto por transação
- tenant/guard.ts:64 (disableCookieCache: true: toda requisição vai ao banco para a sessão) + guard.ts:62-65 (findDbMembership abre outra tx) + tenant/rls.ts:20-31, 70-77 (SET set_config x3 + SET LOCAL ROLE = 4 round trips antes do primeiro select; com requestTx ainda SAVEPOINT/RELEASE por chamada, rls.ts:62-65).
- Um GET simples custa ~12-15 round trips. Latência e uso de pool crescem linearmente com carga.
- Correção: um único `select set_config(...), set_config(...), set_config(...)` (e SET LOCAL ROLE na mesma chamada multi-statement ou via `set_config('role', ...)`); cache curto em memória de sessão+membership com invalidação por revogação; evitar savepoint quando o contexto já é o mesmo.

### P1-4. Listagens sem paginação nem limite (módulo operations e governance)
- modules/operations/store.ts:219 (obligations), 225 (pqrs), 294 (commonArea), 300 (reservation), 367 (workTask), 404 (securityIncident), 432 (sacTicket), 438 (visitorLog), 444 (parcel): select() completo por coproperty, só orderBy.
- visitorLog, parcel, pqrs e reservation crescem sem teto; uma copropriedade antiga devolve milhares de linhas serializadas por request, em tx aberta.
- Correção: paginação por keyset (id/created_at) com limit máximo, como já feito em directorio/service.ts:80-84 e 121-125 e em platform/clients.ts; filtros por status/data.

### P1-5. listApprovals sem limite, com join+group by
- modules/governance/store.ts:41-53: left join approval_vote + groupBy sobre todas as aprovações do tenant, sem limit.
- Custo cresce com aprovações x votos; sem índice dedicado em approval_vote(coproperty_id, approval_id) confirmado (ver "não verificado").
- Correção: paginar; contar votos em subquery/lateral só para a página; confirmar índice.

### P1-6. Import e coeficientes em lotes grandes dentro de uma tx
- modules/directorio/handlers.ts:369-385 (validação em loop é barata, ok) mas service.ts:197-232 (importUnits: um insert multi-row com todas as linhas) e service.ts:255-280 (getCurrentCoefficients faz 2 queries sobre coefficient_value, uma só para sum, que poderia vir do array em memória).
- Insert único com até milhares de linhas é aceitável, mas sem limite de linhas no importador o parâmetro do Postgres (65535) pode estourar. Verifique o limite de linhas em directorio/onboarding.ts.
- Correção: limitar linhas e inserir em chunks de ~1000; calcular a soma em uma única query (ou no JS) em vez de duas.

### P1-7. Pool sem timeouts/limites de vida e sem timeouts de statement
- db/client.ts:28: `new SQL({ url, max: 10, idleTimeout: 30 })`, sem connectionTimeout, maxLifetime, statement_timeout, idle_in_transaction_session_timeout, lock_timeout.
- Uma query/tx travada (lock, handler lento) mantém a conexão indefinidamente; combinado com P0-1/P0-2 vira indisponibilidade total. Pool de 10 é pequeno para uma API que ocupa 1-2 conexões por request.
- Correção: definir esses timeouts no role/URL, dimensionar o pool (ex. 20-30 por instância atrás de pgbouncer em modo transaction, validando compatibilidade com SET LOCAL/set_config, que são transaction-local e portanto compatíveis).

## P2

### P2-1. Health probe continua após timeout
- health.ts:14-29: o deadline de 1 s retorna "timeout", mas a probe de banco segue pendente segurando uma conexão. Se o banco está lento, as sondagens do orquestrador consomem o pool restante.
- Correção: usar AbortSignal/statement_timeout curto na probe, ou probe com conexão dedicada.

### P2-2. Duas queries sobre a mesma tabela para sum
- modules/directorio/service.ts:268-278: select de values e select sum(values) separados. Pode virar uma só (somar no JS ou window sum).

### P2-3. Webhook/pagamentos: cache só em memória por instância
- wompi/client.ts:28-48: cache de 10 min e dedupe de in-flight corretos, com timeout de 10 s (:42, único fetch externo com timeout no código). Com várias instâncias, cada uma faz seu fetch frio; impacto baixo. Registro como ponto positivo; replicar o padrão nas demais chamadas externas.

### P2-4. event_store: max(stream_version) antes de cada append
- livekit/handlers.ts:42-48 e recording-handlers.ts:30 + events/event-store.ts:70-84: leitura de versão e insert em duas queries, com subselect de max no insert. Coberto pela unique (coproperty_id, stream_id, stream_version) (schema.ts:697), então é index-only; aceitável. Em streams `call_token:<user>` o número de eventos cresce sem fim (um por token emitido), tornando o max cada vez mais caro e a tabela inchada.
- Correção: não usar stream por usuário para eventos de alto volume (usar stream por sala/dia) ou política de retenção/partição.

## Índices (cruzado com schema.ts e migrations)
- Presentes e adequados: person(coproperty_id, full_name) (listPersons), memberships(coproperty_id), unit_membership(coproperty_id, unit_id), event_store unique de stream, event_store_unpublished_idx parcial, security_alert/edge_event/access_audit_log por (coproperty_id, tempo).
- Não encontrei índice composto por (coproperty_id, ...) nas tabelas de operations usadas pelos filtros de listagem; migrations/0013 só cria reservation_area_idx. Pode ser coberto pela PK/unique (não confirmei o DDL completo): se a PK é só `id`, os select `where coproperty_id = ?` fazem seq scan (RLS adiciona o mesmo predicado).
- coefficient_value filtra por version_id (service.ts:272-275); confirmar se a PK/unique (version_id, unit_id) cobre.

## Não verificado
- Não medi carga real nem rodei EXPLAIN/pg_stat_statements; as severidades são por análise de código.
- Não li o DDL completo das migrations 0013, 0017 e 0039-0049 para confirmar índices das tabelas de operations, approval_vote, wifi e oncall.
- Não revisei apps fora de apps/api/src (web, edge, mobile), nem a configuração do Postgres (max_connections, pgbouncer, timeouts por role).
- Não audite MQTT: só encontrei referências em testes e schema; não há cliente MQTT em apps/api/src (health.ts marca como not_configured).
- Não verifiquei o comportamento exato do Better Auth/Bun SQL sobre conexões (que getSession use sempre o pool global e não a tx é inferência pela configuração do drizzleAdapter(db); confirme com um teste de concorrência para P0-1).
- Serialização: não encontrei JSON.stringify/parse desnecessário relevante além de events/event-store.ts:58-65 (necessário para o insert em lote).
