---
title: Revisão CTO 2026-12-10, arquitetura (relatório completo)
status: draft
locale: pt-BR
last_updated: 2026-12-10
owner: CTO
---

# Revisão de arquitetura e dívida técnica — apps/api/src (GestiaPH)

Escopo: leitura do código real em /home/user/gestiaph/apps/api/src (main). Sem edições no repo.
Resumo: não encontrei P0 confirmado. A base de RLS está sólida (SET LOCAL ROLE gestiaph_app, FORCE RLS, nil-UUID em guard de plataforma, env fail-closed para dev auth). Os riscos reais são de robustez, consistência e dívida.

## P0
Nenhum confirmado. (Candidato rebaixado: F1, perda de alerta de pânico sob concorrência. Vira P0 se o produto tratar o pânico como função de segurança de vida.)

## P1

### F1. Alertas de pânico/consentimento/token podem falhar com 500 sob concorrência (StreamVersionConflictError sem tratamento)
- security/alert-handlers.ts:10-16 e :55-63; livekit/recording-handlers.ts:29-35; livekit/handlers.ts:58-64.
- Lê `max(stream_version)` e depois chama `appendEvents` com expectedVersion. O stream `security_alert:<coproperty>` é único por copropriedade, então dois alertas simultâneos geram conflito. Só modules/platform/handlers.ts:183 captura `StreamVersionConflictError`; nos outros três o erro cai no onError global (app.ts:~176) como 500 e a transação reverte, incluindo a linha do alerta.
- Correção: helper único `appendWithRetry` no módulo de eventos que releia a versão e tente de novo (2-3 vezes) ou use stream por alerta; mapear conflito residual para 409/503 com Retry-After.

### F2. Violação do ADR-024 item 7 (módulo único de eventos) + duplicação
- `currentStreamVersion` copiada 4 vezes: modules/platform/handlers.ts:103, security/alert-handlers.ts:10, livekit/recording-handlers.ts:29, livekit/handlers.ts:58. Cada uma faz SQL direto em `event_store`.
- ADR-024 diz "Nenhum módulo grava SQL de evento diretamente". Também `countryCode: "CO"` fixo em handlers (alert-handlers, livekit/handlers.ts ~:101).
- Correção: exportar `currentStreamVersion` (ou `appendToStream(tx, ...)` que resolve a versão) de events/event-store.ts e apagar as cópias; derivar país da copropriedade.

### F3. Reserva aceita `unit_id` arbitrário e tipos não validados
- modules/operations/handlers.ts:249-300; modules/operations/store.ts:308-362; db/schema.ts:893 (`unit_id text`, sem FK para `unit`).
- Residente/copropietário pode reservar em nome de qualquer unidade da copropriedade (o próprio handler admite que não há vínculo user→unidade) ou com id inexistente. `area_id`/`unit_id` só são checados por truthiness: um número ou objeto no JSON vai ao driver e vira 500. Datas e guest_count sem teto. Mesma classe: `assignee_user_id` em PATCH /v1/workforce/tasks/:id (handlers.ts:375-392) não verifica que o usuário é membro da copropriedade.
- Correção: validar com schema (zod, já usado em packages/contracts) incluindo `typeof string`, uuid/forma de id, limites; checar `unit` existe e pertence ao usuário (via person.user_id) para papéis residente; checar membership do assignee.

### F4. Sem limite global de corpo de requisição; 22 pontos de `request.json()` sem limite
- index.ts:11 (`app.listen` sem `maxRequestBodySize`); grep `request.json()` em ~16 arquivos. Só directorio (handlers.ts:139 `readBoundedText`) limita.
- Bun aceita 128 MiB por padrão: endpoints autenticados e o webhook Wompi (payments/wompi-routes.ts:~100, antes da verificação de checksum, sem auth) e radius (secret) alocam JSON arbitrário.
- Correção: `serve: { maxRequestBodySize: 1 MiB }` no listen, com exceção explícita para uploads; teste de 413.

### F5. Transações de banco abertas para rotas não autenticadas
- app.ts:391-395 e 408: `/v1/agents/mcp` (POST/GET), `/v1/agents/oauth/{authorize,token,register}`, `/v1/integrations/openbot/oauth/token` envolvem `runInRequestTx` em respostas que não tocam o banco (handleOAuthNotReady) ou em discovery público (initialize, tools/list em integrations/agents/mcp-http.ts:71-90). Cada chamada anônima consome uma conexão do pool.
- Ao mesmo tempo, os aliases openbot (app.ts:399-411) não usam `runInRequestTx` e os equivalentes `/v1/agents/*` usam: comportamento diferente para o mesmo handler.
- Correção: remover o wrapper das rotas not-ready/discovery; padronizar (ou abrir a tx só dentro de tools/call após requireTenantContext); gerar o alias a partir de um único registro de rotas.

### F6. Dois modelos de "uma transação por request" (ADR-001/G-TENANT) em convivência
- tenant/rls.ts:36-46 (`runInRequestTx` + savepoints) vs tenant/request-tx.ts:19 (`withTenantRequest`, usado só em tenant/routes.ts:211). Dos ~60 handlers, só os 37 com `runInRequestTx` em app.ts compartilham tx; council, governance, finance, operations e todo /v1/platform abrem tx próprias; `requireTenantContext` (tenant/guard.ts:~34) lê a membership numa tx separada da que depois roda `withTenantContext`.
- Efeito: nem todo request faz commit/rollback atômico, o critério declarado em rls.ts:35 não vale para operations/governance; e há TOCTOU entre a verificação de membership e a escrita (revogação no meio).
- Correção: escolher um (o `withTenantRequest` já resolve membership e tenant na mesma tx), migrar tudo e apagar o outro; fazer isso por um helper de rota (`tenantRoute(handler)`) em vez de 37 wrappers manuais em app.ts.

### F7. Handlers 501/fixtures em produção bloqueiam o dashboard do conselho
- modules/council/handlers.ts:24 e modules/governance/handlers.ts:84: em produção `DEV_FIXTURES_ENABLED` é false e o gate roda ANTES de `requireTenantContext`, então GET /v1/council/dashboard-summary e /v1/governance/rendicion-status respondem 501 a qualquer pessoa, autenticada ou não. Funcionalidade indisponível em prod e ordem de checagem incorreta (auth deve vir primeiro).
- modules/domain/dev-fixtures.ts:30-60 mantém estado em memória por processo (`rendiciones`, `vendorBid`), invisível a RLS, com token fixo `demo-vendor-bid-token-a`. Está protegido por NODE_ENV (env.ts:51 trata ausência como produção), ok.
- Correção: mover autenticação antes do gate; marcar as rotas como feature flag explícita; persistir rendición/vendor-bid (M32/M43) ou retirar as rotas do roteamento em produção.

## P2

### F8. Padrão de erro inconsistente
- Quatro formatos coexistem: `{error: snake_code, message}` (tenant/errors.ts:192), `{error: "camelCase"}` sem message (security/alert-handlers.ts:31-35, livekit/handlers.ts:66-80, recording-handlers.ts:47-52; códigos como `forbiddenRole`, `invalidBody` vs `forbidden_role` de tenant/errors.ts:130), `{code, message_es_co, request_id}` (integrations/agents/handlers.ts:~94) e `{error:"internal", message}` (app.ts onError). VALIDATION/PARSE do Elysia saem em formato próprio.
- Operations repete 8 vezes o bloco try/catch invalid_json + typeof object (operations/handlers.ts:80-95, 126-141, 255-270, 350-365, 437-455).
- Correção: `errorResponse` único (já existe) + helper `readJsonObject(request)`; contrato de erro documentado no OpenAPI.

### F9. Validação manual vs schemas compartilhados
- packages/contracts (zod) só é usado em tenant/routes.ts e invitations.ts. O resto (operations, platform, wifi, oncall, livekit) faz casts `as {…}` (operations/handlers.ts:101, 253-259, 347, 437) sem checar tipos; `openapi()` (app.ts:~170) não documenta nada porque nenhuma rota declara schema Elysia (`t.*`).
- Correção: contratos zod por endpoint em packages/contracts, reutilizados no web; derivar OpenAPI.

### F10. Arquivos de fixture/reset de dev exportados de módulos de produção
- modules/operations/store.ts:449-563 (`seedOperationsFixtures`, `resetOperationsFixtures` apaga dados da copropriedade AAAA...) e modules/governance/store.ts:111-138 (`resetApprovalFixtures`) vivem no store de produção, importam `DEV_COPROPERTY_A/B` de tenant/dev-store.ts e não têm guarda de NODE_ENV. Nenhuma rota os chama hoje (verificado por grep), mas um import errado apagaria dados reais dessa copropriedade.
- tenant/dev-store.ts é importado por código de produção: guard.ts:2, routes.ts:12, integrations/openbot/memberships.ts:2 (ramos `isDevAuthEnabled()`), db/seed.ts:10.
- Correção: mover seed/reset para db/seed-fixtures.ts e test-helpers; exigir `DEV_NODE_ENVS` no início das funções de reset; isolar dev auth num plugin carregado só em dev.

### F11. Ids de negócio por sequência global entre tenants
- db/schema.ts:827-828, 851, 890: `pqrs_id_seq`/`reservation_id_seq` globais geram `pqrs-NNN`/`res-NNN`; qualquer tenant vê a cadência de volume dos demais pelo salto dos ids (vazamento de metadado). Também obriga a sequência de testes `setval` (store.ts:~558). `radicado_number` já é por tenant (store.ts:237, bem feito com advisory lock).
- Correção: uuid ou id por tenant; exibir somente `radicado_number`.

### F12. Endpoint "interno" RADIUS exposto no listener público, sem rate-limit
- app.ts:~296 `/v1/internal/radius/:coproperty_id/authorize`; modules/wifi/radius-handlers.ts:10-24 e radius-authorize.ts (bcrypt custo 12 por tentativa). Protegido por segredo compartilhado em tempo constante (radius-secret.ts), mas sem limite por IP/usuário ou lockout; atacante com o segredo vaza/queima CPU; sem o segredo, cada tentativa ainda custa um parse JSON.
- Também não há rate-limit nas rotas anônimas (Wompi merchant-config app.ts:~320 chama API externa; vendor-bid token). `grep ratelimit` só encontra Better Auth (auth/auth.ts:13).
- Correção: bloquear `/v1/internal/*` no gateway/ingress ou porta separada; rate-limit por IP/usuário; cache TTL do merchant-config.

### F13. Rota de assembleia de LiveKit sem verificação de existência
- livekit/handlers.ts:~85-90: qualquer resident/copropietario obtém token para qualquer UUID de assembleia da própria copropriedade (sala `assembly:<id>` não validada, não há tabela M10). Confinado ao tenant (nome da sala inclui coproperty), reconhecido no comentário como gap.
- Correção: validar contra a tabela de assembleias quando M10 existir; até lá limitar o papel e emitir token com TTL curto.

### F14. Mutações de domínio sem evento/auditoria (ADR-020/024)
- appendEvents só aparece em platform/handlers, livekit e security (grep). PQRS (createPqrs, changePqrsStatus), voto de aprovação (governance/store.ts:70-100), publicação de coeficiente, reservas e tarefas não gravam evento nem `access_audit_log`. ADR-020 diz "cada mudança de estado grava uma linha de evento na mesma transação" e ADR-024 prevê coeficiente e assembleia.
- Voto de aprovação conta 1 voto por usuário (store.ts:75-95); não pondera por coeficiente nem registra a decisão como fato (relevante para Ley 675).
- Correção: eventos `operations.pqrs.status_changed.v1`, `governance.approval.voted.v1`, etc., na mesma tx.

### F15. Acoplamento entre módulos e pastas de topo
- Estrutura mista: `modules/*` ao lado de `tenant/`, `security/`, `livekit/`, `payments/`, `wompi/`, `comms/`, `cctv/`, `integrations/`. Os módulos importam diretamente tenant/guard, tenant/rls, db/schema.ts (1097 linhas, todos os tables) e `auth/roles` (listas de roles espalhadas em cada handler: operations/handlers.ts tem ≥12 arrays `allowed` literais).
- Correção: matriz de permissões central (`policy.ts` por módulo ou tabela única role×ação) com teste de snapshot; dividir db/schema.ts por bounded context (ADR-030 mapa-contextos).

### F16. Arquivos grandes
- db/schema.ts 1097 linhas; modules/operations/store.ts 563 (nove agregados num arquivo, tipos+mappers+seeds+reset); modules/operations/handlers.ts 527; app.ts 415 (registro manual de ~110 rotas, ROUTE_LIST duplicando as rotas à mão, app.ts:~108-170, já desatualizado: faltam /v1/calls/*, /v1/units, /v1/wifi, /v1/platform/*).
- Correção: um plugin Elysia por módulo (`.use(operationsRoutes)`) e gerar ROUTE_LIST do próprio router.

### F17. Cobertura de testes em rotas críticas
- Sem arquivo de teste que referencie: security/alert-handlers.ts (existem alert-rls.test e alert-rules.test, que cobrem RLS e regras, mas não o fluxo HTTP/concorrência), livekit/recording-handlers.ts (165 linhas; há recording-consent.test), modules/wifi/guest-service.ts, tenant/auth-dev.ts, integrations/agents/well-known.ts. Verificação por nome de arquivo (grep do basename nos *.test.ts), pode haver cobertura indireta via app.test.ts.
- Faltam testes: concorrência de alertas (F1), body gigante (F4), reservas com unit_id alheio (F3), isolamento de governance/council entre tenants (há tenant-isolation.test só em operations, oncall, wifi), `GET /v1/finance/month-close` só 501.

### F18. Rotas 501 permanentes e superfície de pagamento sem auth
- payments/wompi-routes.ts:~78 checkout-signature (POST sem sessão) valida e responde 501; quando for implementado, precisa de requireTenantContext e payment intent (M9 D-7). Registrar como pré-condição para não esquecer a autenticação.
- finance/handlers.ts devolve sempre 501 depois de checar roles.

## O que NÃO verifiquei
- apps/web, apps/marketing, packages/* (exceto trechos de packages/contracts/src/tenant.ts); migrations SQL (0001-0030), políticas RLS e GRANTs reais: confiei nos comentários e no código; não rodei rls-inventory.test.ts nem a suíte.
- Não executei o app, testes, lint ou type-check; nada foi validado em runtime (as conclusões sobre concorrência F1 são por leitura).
- Não li por inteiro: modules/platform/{billing,sales,sales-proposals,onboarding,ops,clients,compliance}.ts, modules/directorio/service.ts, modules/wifi/*, modules/oncall/*, auth/auth.ts, wompi/*, comms/*, cctv/*, push/*, observability/*, edge/*, integrations/openbot/tools.ts, livekit/{tokens,rooms,webhooks,walkie}.ts, events/event-store.ts além de appendEvents.
- Não conferi os ADRs 002-023, 025-031 contra o código, só ADR-001 e ADR-024 (e referência a ADR-020). Não verifiquei conformidade com ADR-025 (Better Auth) além do uso em guard/routes, nem ADR-027 (OpenTelemetry).
- Não auditei dependências nem segredos/CORS em profundidade (cors usa env.WEB_ORIGIN com credentials: true, app.ts:~173; não validei o valor em produção além de env.ts).
