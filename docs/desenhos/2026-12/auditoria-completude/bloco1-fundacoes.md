# GestiaPH — Auditoria de completude, Bloco 1 (fundações)

Módulos auditados: **M2** acesso/permissões · **M1** diretório/onboarding · **M73** eventos ·
**M74** notificações · **M34** auditoria/compliance.

## Método e snapshot (ler antes de usar os números)

- Somente leitura sobre o código local em `~/workspace/GestiaPH`, via `ls`/`grep`/`sed`.
  **Nenhum código do repo foi executado** (sem testes, sem seed, sem Graphify/brain — a ordem
  da tarefa prevalece sobre o `AGENTS.md` do repo neste ponto). Portanto: presença de teste
  ≠ teste verde; toda afirmação é de existência/ausência e de ligação entre peças.
- Snapshot local: HEAD `752e49da` ("docs(sd): archive revisao (88 docs) with link rewrite"),
  arquivos datados de 2026-12-12, journal de migrations até
  `0108_fix_rls_policies_to_app_role` (76 arquivos `.sql` em `apps/api/db/migrations/`,
  com buracos de numeração, ex. 0054–0080 ausentes). **Este checkout está atrás do GitHub**
  (a memória do projeto registra journal em 0150+ em 2026-12-15/16). Conclusões valem para
  este snapshot; antes de abrir PR, revalidar contra a `main` atual — em especial os achados
  marcados ⚠️, que podem já ter sido corrigidos nos merges posteriores.
- Specs de referência neste snapshot: `docs/specs/modulos/M1-directorio.md`,
  `docs/specs/modulos/M2-acceso-roles.md`, `docs/specs/modulos/M34-compliance.md`.
  **M73 e M74 não têm spec** neste snapshot: só a linha no catálogo
  (`docs/programa/catalogo-modulos.md:82-83`, "En redacción por el CTO (ADR-034); sin spec aún").
- As seções "Estado real no repo" das specs de M2 e M34 estão **defasadas** (M2 diz que não há
  MFA/convite no web; M34 diz "zero resultados" para auditoria — ambos já existem em parte).
  Não usar a spec como evidência de estado; usar este relatório + grep.

## Resumo executivo

| Módulo | Estado neste snapshot | Ponta-a-ponta fecha? | Lacuna central |
| --- | --- | --- | --- |
| M2 acesso/permissões | Parcial avançado: auth real, RBAC por papel, RLS, convites, MFA | Quase — quebra num papel | ⚠️ `supervisor_seguridad` é convidável na UI/contrato mas rejeitado pelos CHECKs do banco; sem listar/alterar/revogar membros |
| M1 diretório/onboarding | Parcial: unidades/pessoas/coeficientes/import CSV com telas | Não | Sem rota/contrato/tela para vincular pessoa↔unidade (`unit_membership` só seed/fixture escreve) |
| M73 eventos | Núcleo forte, desligado: event store + outbox + relay testados | Não | ⚠️ Nada em produção chama o relay nem registra handlers: eventos acumulam sem publicar |
| M74 notificações | Embrionário: assinatura push + provider, sem envio | Não | Nenhum chamador de envio, sem service worker web, sem inbox/preferências/log de entrega, WhatsApp zero |
| M34 auditoria | Domínio puro órfão + log de acesso estreito | Não | Sem tabela `audit_log`: a cadeia de hash de `audit-trail/domain.ts` não tem persistência, rota, contrato nem tela |

Ordem sugerida das fatias (dependência real): M2 (drift do papel) → M73 (ligar o relay) →
M74 (primeiro consumidor) → M1 (vínculo pessoa↔unidade) → M34 (persistir `audit_log`).

---

## M2 — Acesso e permissões

### Evidência

**Tabelas/migrations**
- Better Auth: `user`, `session`, `account`, `verification`, `rateLimit`, `twoFactor` em
  `apps/api/src/db/auth-schema.ts` (migrations `0000_better_auth_core.sql`,
  `0019_two_factor.sql`, `0028_auth_rate_limit.sql`).
- Tenant/RBAC em `apps/api/src/db/schema.ts`: `platform_role_grant` (l.46, CHECK com os 5
  papéis de plataforma, policy self-select `TO gestiaph_app`), `management_companies` (l.73),
  `coproperties` (l.91), `memberships` (l.122; PK user+coproperty, `roles text[]`, policies
  self-select + tenant + restritivas de vínculo ACTIVE da migration 0085),
  `membership_invitation` (l.805) e `access_audit_log` (l.847) — migrations
  `0001_tenant_rls.sql`, `0005_platform_role_grant.sql`, `0010_m2_invitations_audit.sql`,
  `0011_membership_invitation_state_guard.sql`, `0021_platform_roles.sql`,
  `0085_membership_active_link_scope.sql`, `0108_fix_rls_policies_to_app_role.sql`.
- Sessões de suporte de plataforma: tabela `platform_support_session`
  (`0022_platform_support_session.sql`, `0025_..._read.sql`, `0031_..._support_log.sql`,
  `0081_..._insert_guard.sql`) — **sem entrada correspondente em `schema.ts`** (acesso via SQL
  cru em `apps/api/src/modules/platform/compliance.ts:47-48`).
- **Não existe tabela de permissões**: autorização é só papel (`roles.ts`) + checks por handler.
  `grep -i permission` em `schema.ts`/`session.ts`/`roles.ts` não retorna modelo algum.

**Papéis** — 18 ids em `apps/api/src/auth/roles.ts:6-25` (5 de plataforma, director, admin_ph,
accountant, 4 de consejo, revisor_fiscal, porteria, supervisor_seguridad, staff, residente,
copropietario), com labels es-CO e conjuntos `COUNCIL_SHELL_ROLES`/`FISCAL_OVERSIGHT_ROLES`.

**Rotas API** (`apps/api/src/app.ts`)
- `.all("/api/auth/*")` → Better Auth (`authHandler`), `GET /v1/me` (macro `auth:true`),
  `GET /v1/session/memberships`, `POST /v1/session/active-coproperty`,
  `POST /v1/memberships/invitations`, `POST /v1/memberships/invitations/accept`,
  `GET /v1/tenant/ping`; plataforma: `GET /v1/platform/coproperties`,
  `POST /v1/platform/support-sessions`, `GET /v1/platform/compliance/support-sessions`
  (+ demais `/v1/platform/*` de sales/ops/finance/clients).
- Auth configurada em `apps/api/src/auth/auth.ts`: email+senha com verificação obrigatória,
  reset com revogação de sessões, MFA TOTP+backup codes (plugin `twoFactor`), rate limit em
  banco por rota sensível, origem confiável obrigatória, sessão 7d/cache 5min. Guard de tenant
  em `apps/api/src/tenant/guard.ts` (sessão sem cookie-cache + membership + vínculo
  `coproperty_management` ACTIVE, fail-closed); convites em `apps/api/src/tenant/invitations.ts`
  (só `admin_ph` cria; aceite exige email verificado igual ao convite; token só como hash;
  aceite+Membership+auditoria numa transação; liga `person.user_id` para residente/copropietario).
- Copropiedad ativa **não é estado do servidor** em produção: cliente manda `X-Coproperty-Id`
  por requisição; o POST de switch só valida e audita (`tenant/routes.ts:168-211`).

**Contratos** — `packages/contracts/src/session.ts` (me, memberships, active-coproperty, ping,
invitation created/accepted), `packages/contracts/src/tenant.ts` (`INVITABLE_ROLES`, bodies de
convite), `packages/contracts/src/access.ts` (só door-unlock). Exportados no `package.json`
de `@gestiaph/contracts` (`./session`, `./tenant`, `./access`). OpenAPI cobre
`GET /v1/session/memberships` e os dois POST de convite (`apps/api/src/openapi/catalog.ts:405,418,427`).

**Telas web** — `apps/web/src/features/auth/pages/`: Login, SignUp, Recover, ResetPassword,
Mfa, Invitation (rotas `/entrar /registro /recuperar /restablecer /mfa /invitacion` em
`features/auth/routes.ts`); `apps/web/src/features/cuenta/pages/SeguridadPage.tsx`
(`/cuenta/seguridad`); convite de equipe em
`apps/web/src/features/administracion/pages/EquipoPage.tsx` (checkboxes de `INVITABLE_ROLES`,
POST via `features/administracion/api.ts:94`); gate/sessão em `apps/web/src/auth/`
(AuthGate, session, switch-coproperty, dev-auth).

**Seed** — `apps/api/src/db/seed/modules/users.ts` (usuários demo + `platform_role_grants`),
`memberships.ts` (membership por usuário/copropiedad, incl. demo SUSPENDED), `tenants.ts`
(2 administradoras, 4 copropiedades, vínculos ACTIVE via `tenant/owner-write.ts`).
Registro em `apps/api/src/db/seed/index.ts`. Sem seed de convites nem de `access_audit_log`.

**Testes** — `apps/api/src/auth/`: 5 arquivos/24 testes; `apps/api/src/tenant/`: 34 arquivos/
297 testes (RLS cross-tenant em 6 arquivos `cross-tenant-probes-g1..g6`, guard, convites HTTP,
revogação, paridade de contratos); web auth: 2 arquivos/10 testes; e2e `e2e/login.e2e.ts`,
`e2e/auth-gate.e2e.ts`, `e2e/real/login-landing.real.e2e.ts`. Muitos testes de RLS são
`describe.skipIf(!TEST_DATABASE_URL)` — sem Postgres eles não provam nada localmente.

**Eventos/notificações** — M2 quase não emite evento de domínio: `grep appendEvents` em
`tenant/`, `auth/` = zero (o único evento próximo é `access.support_session.started.v1` de
`modules/platform/handlers.ts`). Auditoria de acesso vai para `access_audit_log`
(`tenant/audit.ts`: switch, invitation.create/accept + ações vendor M43). Email transacional
existe só para auth/convite (`auth/email-sender.ts`: Gmail SMTP em produção, outbox local em
dev/teste; usado por `auth.ts` e `invitations.ts:106`).

### Lacuna ponta-a-ponta

1. ⚠️ **Drift do papel `supervisor_seguridad` quebra o convite.** O papel existe em
   `auth/roles.ts:21`, é convidável (`packages/contracts/src/tenant.ts:21` `INVITABLE_ROLES`,
   logo aparece como checkbox em `EquipoPage.tsx`) e é exigido pelo door-unlock
   (`apps/api/src/access/door-unlock-rules.ts:5`). Mas está **ausente** de:
   `memberships_roles_check` (`schema.ts:141`, migration `0008_hardening_indexes.sql:81`),
   `membership_invitation_roles_check` (`schema.ts:835`, migration `0010:20`) e
   `COPROPERTY_ROLE_IDS` (`packages/contracts/src/session.ts:7-25`, cujo comentário promete
   "Every RoleId"). Resultado: convidar supervisor de segurança passa na validação Zod e
   **falha no INSERT** (check violation → 500), e mesmo que existisse a membership, a resposta
   de `GET /v1/session/memberships` não validaria no contrato. Só o dev-store o tem
   (`tenant/dev-store.ts:80`) — ou seja, funciona em dev-auth e quebra em produção.
2. **Sem gestão de membros**: não há rota para listar membros de uma copropiedad, alterar
   papéis, remover/revogar membership ou revogar sessões de um usuário (só convidar e aceitar;
   `app.ts` só tem os 2 POST de convite). Quem sai da administradora continua com acesso até
   alguém mexer no banco. A spec registra isso como pendente (M2-5 "remoción pendiente").
3. **Sem concessão de papel de plataforma por API** (grant é owner/seed apenas; M2-6 parcial)
   e sem auditoria da listagem de plataforma.
4. Autorização é papel grosso por handler, sem matriz P-*→papel testada de forma central
   (M2-4: documentado, prova pendente) — cada módulo reinventa seu gate
   (ex. `directorio/handlers.ts` tem 4 contextos de leitura próprios).

### Menor fatia executável seguinte

**Corrigir o drift de `supervisor_seguridad`** (1 PR pequeno, sem feature nova): migration no
slot da fila alterando os dois CHECKs (`memberships`, `membership_invitation`) para incluir o
papel + `schema.ts` espelhado + `COPROPERTY_ROLE_IDS` + teste de paridade que compare
`roles.ts` × `INVITABLE_ROLES` × `COPROPERTY_ROLE_IDS` × listas dos CHECKs (o
`tenant/contracts-parity.test.ts` atual não cobre os CHECKs do banco). Critério de aceite:
convidar e aceitar `supervisor_seguridad` em Postgres real e listar memberships validando no
contrato. Fatia seguinte (maior): listar/alterar/revogar membership com auditoria.

---

## M1 — Diretório e onboarding

### Evidência

**Tabelas/migrations** (`apps/api/src/db/schema.ts`, todas com RLS `copropertyIsolation`
`TO gestiaph_app` salvo indicação)
- `space_node` (l.199, árvore espacial M67, profundidade ≤6, FK composta same-coproperty),
  `unit_kind` (l.243), `unit` (l.261), `person` (l.303; único por documento na copropiedad,
  `user_id` ligável ao Better Auth), `unit_membership` (l.590; papel copropietario/residente,
  vigência `valid_from/valid_to`, índice único de 1 copropietario ativo por unidade),
  `coefficient_version` (l.622; draft/published/superseded), `coefficient_value` (l.646;
  `numeric(10,6)`, CHECK só `>= 0`), `coproperty_management` (l.680; vínculo
  administradora↔copropiedad com status), `jurisdiction_rule` (l.737; global, sem RLS de tenant).
- Migrations: `0003_m1_directorio_e0.sql`, `0007_coefficient_immutability.sql`,
  `0033_person_user_link.sql`, `0037_space_node.sql`, `0040_unit_kind.sql`,
  `0084_coproperty_management_link_birth.sql`, `0085_membership_active_link_scope.sql`,
  `0107_unit_type_kind_fk.sql`.

**Rotas API** (`apps/api/src/app.ts:478-500`, handlers em
`apps/api/src/modules/directorio/handlers.ts`, serviço em `service.ts`, CSV em `onboarding.ts`)
- `GET/POST /v1/space-nodes`, `GET /v1/space-nodes/validation`, `POST /v1/space-nodes/template`
- `GET/POST /v1/units`, `PATCH /v1/units/:id`
- `GET/POST /v1/persons` (sem PATCH/DELETE)
- `POST /v1/onboarding/imports` (CSV de unidades, atômico, ≤5000 linhas/1MB, erro por linha)
- `GET /v1/coefficients/current`, `POST /v1/coefficients/versions`,
  `POST /v1/coefficients/versions/:id/publish` (soma exata 100 no publish, SQL numeric)
- `GET /v1/unit-kinds`
- Gates por papel no handler: escrita `admin_ph` (unidades também `director`); leitura
  admin/director/consejo com mascaramento de contato de pessoa por nível
  (`handlers.ts:91-165`); staff só lê unidades. **Copropietario/residente: 403** no diretório.
- Onboarding de plataforma é outro fluxo: `POST /v1/platform/onboarding/runs` etc.
  (`modules/platform/onboarding.ts`) — não confundir com o import M1.

**Contratos** — `packages/contracts/src/directorio.ts` (278 linhas: unit/person/coefficient/
import + oncall/wifi misturados no mesmo arquivo). OpenAPI cobre units/persons/import/
coefficients (`openapi/catalog.ts:721,803,812,821`).

**Telas web** — `apps/web/src/features/directorio/pages/`: Unidades, Personas, Coeficientes,
Importar, Configuracion (rotas `/directorio/*` em `features/directorio/routes.ts`, nav por
papel espelhando o backend); clientes em `unidades-api.ts`, `personas-api.ts`,
`configuracion-api.ts`.

**Seed** — `seed/modules/tenants.ts`, `residents.ts` (unidades, pessoas e **vínculos
`unit_membership`** com ids estáveis), `spatial.ts` (torre/pisos). **Sem seed de versão de
coeficientes** (`grep coefficient` em `db/seed/` = zero): demo nasce sem coeficiente publicado.

**Testes** — `apps/api/src/modules/directorio/`: 6 arquivos/129 testes (handlers, service,
onboarding CSV, read-roles, contrato HTTP, proxy-power); `tenant/m1-directorio-rls.test.ts`;
web: 1 arquivo/6 testes (`unit-write.test.ts`). Vários `skipIf(!TEST_DATABASE_URL)`.
Domínio órfão: `modules/directorio/proxy-power/domain.ts` (224 linhas + 317 de teste) sem
nenhum importador fora da própria pasta.

**Eventos/notificações** — zero: `grep appendEvents` em `modules/directorio/` = nenhum.
Criar unidade/pessoa, importar e publicar coeficiente **não emite evento nem auditoria**
(a spec pede auditoria de escrita RN-7/M1-6 e T-15, ambos spec-only). Os tipos
`coefficient.version.drafted/published.v1` só aparecem em testes de `events/`, nunca em produção.

### Lacuna ponta-a-ponta

1. **Vínculo pessoa↔unidade não é operável pelo produto.** Não há rota, contrato nem tela para
   criar/listar/encerrar `unit_membership` (`grep unit_membership` em `app.ts`,
   `openapi/catalog.ts`, `packages/contracts/`, `features/directorio/` = zero). Quem escreve:
   só seed (`seed/modules/residents.ts:119,154`) e fixture
   (`modules/operations/resident-fixture.ts:41`). Quem lê e depende: polls
   (`modules/polls/store.ts:263`), LiveKit (`livekit/handlers.ts:31`,
   `livekit/assembly-access.ts:23`), `service.ts:402 unitIdsOfUserIn`. Consequência: onboarding
   real cadastra unidade e pessoa, convida o residente (M2 liga `person.user_id`), mas **ninguém
   consegue dizer de qual unidade ele é** — voto, chamada e reserva por unidade ficam
   inalcançáveis fora do seed. A própria spec registra: "Vínculo persona-unidad: ausente"
   (§9) e backlog M1-10.
2. Pessoa sem edição/exclusão/anonimização (M1-8 spec-only); import só de unidades em CSV
   (sem pessoas, sem coeficientes, sem Excel, sem idempotência/`import_id`).
3. Coeficiente: soma 100 é constante no código (`service.ts` publish), não lê
   `jurisdiction_rule` (que só é lida por documents, `modules/documents/service.ts:75`);
   valor 0 é aceito pelo CHECK (`>= 0`) — M1-7/T-8..T-11 spec-only.
4. Copropietario não lê a própria unidade/coeficiente (US-4/M1-9 ausente).

### Menor fatia executável seguinte

**CRUD mínimo de `unit_membership`** (fecha o onboarding): `POST /v1/unit-memberships`
(admin_ph; valida pessoa/unidade da mesma copropiedad via FK composta já existente, papel,
vigência; 409 no segundo copropietario ativo pelo índice único já existente),
`GET /v1/unit-memberships?unit_id=|person_id=`, `PATCH /v1/unit-memberships/:id` só para
encerrar (`valid_to`), contrato em `packages/contracts/src/directorio.ts`, ação "vincular"
em `PersonasPage`/`UnidadesPage`, testes T-13 da spec + cross-tenant. Sem migration nova
(tabela e índice já existem) — é a fatia mais barata que destrava M7/M10/M65 para cliente real.

---

## M73 — Eventos de domínio

### Evidência

**Tabelas/migrations**
- `event_store` (`schema.ts:771`): `seq` identity, `event_id` único, coproperty, country,
  stream+versão (único por coproperty/stream/versão), `type` com CHECK de formato
  `a.b.c.vN`, payload jsonb, actor/correlation/causation, `published_at` (outbox na mesma
  tabela). Migration `0004_event_store.sql` (trigger append-only: bloqueia UPDATE/DELETE
  exceto `published_at`).
- `processed_event` (`schema.ts:1984`, PK consumer+event_id) para idempotência de consumidor.
- Relay: `0091_outbox_relay_functions.sql` (funções `outbox_list_tenants_with_pending` —
  só ids, papel `gestiaph_relay` — e `outbox_mark_published` com trava de tenant).
- `analytics_projector_dlq` (`schema.ts:2621`) existe, mas é do M75 e **sem uso fora do schema**
  (`grep` só acha a definição): não é DLQ do relay.

**Código** (`apps/api/src/events/`, ~950 linhas de produção)
- `event-store.ts`: `appendEvents` transacional com versão esperada de stream,
  `appendEventsWithRetry`, `readStream`, `EVENT_TYPE_PATTERN` (3 segmentos + `.vN`).
- `pii-guard.ts`: rejeita chaves de PII no payload.
- `outbox-relay.ts`: `HandlerRegistry` (prefixo em fronteira de segmento), `relayOnce`
  at-least-once, ordem por stream com held-back em falha, opção `unhandled: publish|hold`.
- `event-store-outbox.ts`: `TenantScopedOutbox` (RLS por tenant, `FOR UPDATE SKIP LOCKED`),
  `listTenantsWithPending`, `relayTenants`, `relayPendingTenants` (teto por tenant).
- `platform-outbox.ts`: adaptador para eventos sem copropiedad (UUID zero/`ZZ`).

**Produtores reais** (fora de teste, 21 tipos): door-unlock, LiveKit (token/recording/room),
communications (`communications.notice.published.v1`), documents (3), operations/reservas (3),
platform support-session, polls (3), procurement vendor (4), workforce, security alert.
Arquivos: `access/door-unlock-handlers.ts`, `livekit/{handlers,recording-handlers,webhooks}.ts`,
`modules/communications/store.ts`, `modules/documents/service.ts`, `modules/operations/store.ts`,
`modules/platform/handlers.ts`, `modules/polls/store.ts`,
`modules/procurement/vendor-bid-drizzle-repository.ts`, `modules/workforce/service.ts`,
`security/alert-handlers.ts`. M1, M2, M34, M74 **não produzem** evento algum.

**Consumidores reais**: exatamente um — Wi-Fi de evento
(`apps/api/src/modules/wifi/event-handlers.ts`: `registerWifiEventHandlers` registra
confirmed/cancelled de reserva, idempotente). `recordProcessedEvent`
(`modules/communications/store.ts:141`) existe com o comentário literal "No consumer exists
in PR 1".

**Rotas/contratos/telas/seed**: nenhuma rota HTTP de eventos, nenhum contrato em
`packages/contracts/` (sem `events.ts`), nenhuma tela, nenhum seed de eventos.

**Testes** — `apps/api/src/events/`: 7 arquivos/68 testes (store, retry, outbox, relay,
funções 0091 com 684 linhas, pii-guard, platform-outbox); os de Postgres são
`skipIf(!TEST_DATABASE_URL)`.

### Lacuna ponta-a-ponta

1. ⚠️ **O relay nunca roda em produção.** `relayPendingTenants` e `registerWifiEventHandlers`
   só são chamados em teste (`events/outbox-relay-functions.test.ts:545`; grep em
   `apps/ scripts/ infra/ compose.yaml` não acha outro chamador). `apps/api/src/index.ts`
   sobe só o HTTP (sem loop/worker/agendador) e `app.ts` não registra handler algum.
   Resultado: todo evento produzido fica com `published_at IS NULL` para sempre; o consumidor
   Wi-Fi de reservas é código morto em produção; qualquer projeção/notificação futura nasce
   sobre um backlog não drenado.
2. **Sem DLQ/backoff/contagem de tentativas** no relay: handler que sempre falha segura o
   stream indefinidamente a cada passada (sem `attempts`/`next_attempt_at` em `event_store`),
   e o resultado `failed[]` não tem destino (sem log/métrica/alerta ligado, pois nem o loop existe).
3. **Sem catálogo de eventos versionado**: tipos são strings soltas nos produtores, payload sem
   schema Zod em `packages/contracts/`; renomear campo quebra consumidor em silêncio.
   Decisão `unhandled` também não foi tomada: com o default `publish`, ligar o relay
   **descarta** (marca publicado) todo o backlog sem consumidor — inclusive eventos que o
   M74/M75 vão querer.
4. Sem leitura operacional: ninguém consegue responder "quantos eventos pendentes por tenant/
   tipo" por API/tela (só SQL manual).

### Menor fatia executável seguinte

**Ligar o relay no processo da API** (sem migration): em `apps/api/src/index.ts`, criar o
`HandlerRegistry`, registrar `registerWifiEventHandlers`, rodar `relayPendingTenants` em loop
com intervalo por env, log estruturado do `RelayResult` (published/failed/heldBack/tenants),
parada limpa no shutdown existente (`shutdown.ts`) e flag para desligar. Decidir e registrar
explicitamente o destino do backlog sem consumidor antes de ligar (`unhandled:"hold"` segura
streams sem consumidor; `publish` os descarta — a escolha é de produto, não pode ser default
silencioso). Aceite: reserva confirmada gera credencial Wi-Fi de evento em ambiente real e
`published_at` avança; teste de integração do loop com Postgres. DLQ/backoff e catálogo de
payloads são a fatia seguinte.

---

## M74 — Notificaciones

### Evidência

**Tabelas/migrations** — uma só: `push_subscription` (`schema.ts:569`; coproperty, user,
endpoint/p256dh/auth, único user+endpoint, RLS), migration `0050_push_subscription.sql`.
Não há tabela de notificação/inbox, preferência por canal, template, fila de envio ou log de
entrega (`grep -i notificat` em `apps/api/src`, `apps/web/src`, `packages/contracts/src` só
acha menções em agents/security, nenhum módulo).

**Rotas API** (`app.ts`) — `GET /v1/push/vapid-public-key`, `POST /v1/push/subscriptions`,
`DELETE /v1/push/subscriptions` (`apps/api/src/push/handlers.ts`: exige contexto de tenant,
valida endpoint). Nenhuma rota de enviar, listar notificações ou preferências.

**Provider** — `apps/api/src/push/web-push-provider.ts`: `WebPushProvider` (VAPID, timeout 5s)
atrás da interface `PushProvider` (`push-rules.ts:44`, "FCM e APNs plugam depois").
**Nenhum chamador**: `grep WebPushProvider` fora de `push/` = zero; ninguém chama `send`.

**Contratos** — `packages/contracts/src/push.ts` (23 linhas: vapid key, subscribe/unsubscribe).
Sem contrato de notificação/preferência/entrega.

**Telas web** — nenhuma: sem service worker (`apps/web/public/` só tem `theme-init.js` e
`health/`), sem `pushManager`/`Notification`/`/v1/push` em `apps/web/src`, sem sino/inbox,
sem tela de preferências. Ou seja, nem a assinatura push é alcançável pela UI — a rota existe
sem cliente.

**Canais** — email só transacional de auth/convite (`auth/email-sender.ts`, ver M2), sem
template de notificação nem fila. WhatsApp: **zero código** (`grep -i whatsapp|baileys` em
`apps/`, `packages/`, `package.json`s = nada), apesar da decisão D6 (Baileys) registrada na
memória do projeto. SMS: nada. Push nativo (FCM/APNs): só o comentário na interface.

**Seed** — nenhum (sem `push_subscription` demo; e assinatura real depende de navegador).
**Testes** — `apps/api/src/push/`: 3 arquivos/15 testes (handlers HTTP, regras, provider).
**Eventos** — M74 não consome evento algum (o candidato natural,
`communications.notice.published.v1`, não tem consumidor) e não emite evento de entrega.

### Lacuna ponta-a-ponta

É o módulo mais vazio do bloco: existem as duas pontas de infraestrutura (guardar assinatura,
classe que sabe enviar) e **nada no meio nem nas bordas** — sem gatilho (evento), sem
destinatários (quem recebe o quê), sem preferência/opt-in por canal, sem conteúdo/template
es-CO, sem registro de entrega/falha, sem cliente web para assinar, sem WhatsApp/email de
notificação. Comunicado publicado (M6) hoje só aparece para quem abrir a tela; residente não
é avisado de nada (reserva, PQRS, cobrança, portería idem).

### Menor fatia executável seguinte

Depende da fatia do M73 (relay ligado). **Primeiro consumidor real, um canal, um evento**:
handler de `communications.notice.published.v1` registrado no relay que (a) resolve
assinaturas `push_subscription` da copropiedad, (b) envia via `WebPushProvider` com título/
corpo es-CO do announcement (payload do evento só tem ids — buscar a linha no handler),
(c) idempotência por `processed_event` (consumer `m74.push.announcement`), (d) apaga
assinatura `gone` (410), mais o cliente mínimo: service worker + botão "activar
notificaciones" que chama `POST /v1/push/subscriptions`. Aceite ponta-a-ponta: admin publica
comunicado → residente com push ativo recebe no navegador; repetir o evento não duplica.
Tabela de entrega/preferências e WhatsApp (Baileys, com opt-in e número da administradora)
são fatias posteriores, nesta ordem.

---

## M34 — Compliance e pista de auditoria

### Evidência

**Domínio puro (órfão)** — `apps/api/src/modules/audit-trail/domain.ts` (482 linhas):
cadeia append-only com hash SHA-256 encadeado por tenant (`appendAuditEntry`, `verifyChain`,
`GENESIS_HASH`), guarda de campos proibidos/PII e de voto em claro, retenção como parâmetro
(sem constante legal), export para auditor com `actorRef` hasheado e redação
(`buildAuditorExport`). Teste próprio: `domain.test.ts`, 441 linhas/47 testes.
**Nenhum importador** fora da própria pasta (`grep audit-trail|appendAuditEntry|verifyChain`
em `apps/`+`packages/` = só o teste). Sem tabela, rota, contrato, tela ou seed correspondentes.

**O que existe de auditoria persistida** (fragmentado por módulo, sem cadeia de hash):
- `access_audit_log` (`schema.ts:847`, migration `0010` + trigger append-only, grants
  SELECT/INSERT, FORCE RLS `0020`, policy de support-session `0025`, `details` jsonb e ações
  vendor em `0092`, policies `TO gestiaph_app` em `0108`). Ações fechadas por CHECK: switch de
  copropiedad, convite create/accept e 8 ações do portal vendor. Escritor único:
  `apps/api/src/tenant/audit.ts` (`recordAccessAudit`). **Sem rota de leitura** — ninguém
  consulta esse log pela API/web.
- `platform_support_session` (migrations `0022/0025/0031/0081`, sem `schema.ts`) +
  `GET /v1/platform/compliance/support-sessions` (`modules/platform/compliance.ts`, papel
  platform_compliance/operator) e `POST /v1/platform/support-sessions` com evento
  `access.support_session.started.v1`. É a única superfície "compliance" real.
- `platform_tenant_creation_audit` (`0095_platform_tenant_shell.sql`,
  `0096_..._no_truncate.sql`).
- Logs de módulo: `oncall_contact_audit`, `intranet_post_audit`, `fraud_audit_event`,
  `document_access_log`, `staff_change_log` (todos em `schema.ts`) — cada um com seu formato,
  nenhum alimenta uma trilha única.
- Observabilidade técnica (não é auditoria de negócio): `apps/api/src/observability/`
  (logger com redação, métricas RED, `/metrics` protegido em `app.ts:395`).

**Contratos/telas** — nenhum contrato de auditoria/compliance em `packages/contracts/`.
Web: área `/plataforma/cumplimiento` existe no catálogo
(`apps/web/src/features/plataforma/areas.ts:30`, módulo M34) mas cai no shell
`PlataformaAreaPage.tsx`, cujo comentário diz literalmente "It calls no API". Sem tela de
trilha, checklist, conflito de interesse, ROPA/consentimento ou retenção.

**Seed** — nenhum. **Testes** — domínio 47; compliance de plataforma em
`modules/platform/compliance.test.ts`, `platform-compliance-db.test.ts`,
`support-session*.test.ts` (pasta platform: 27 arquivos/216 testes no total).
Os T-1..T-9 da spec M34 (UPDATE/DELETE negados, quebra de cadeia, purga, export sem PII…)
seguem sem implementação de integração — só a parte pura de cadeia/export tem teste unitário.

### Lacuna ponta-a-ponta

Não há trilha de auditoria do produto: ações sensíveis de M1 (publicar coeficiente, importar),
M2 (mudar papel — que nem existe), financeiro, assembleia etc. ou não gravam nada, ou gravam
em log próprio incompatível. O núcleo que resolveria (domínio com hash encadeado) está
pronto e testado, mas **desconectado**: sem `audit_log` persistido, a verificação de cadeia,
o export ao auditor/revisor fiscal e a retenção/purga da spec (M34-1..M34-7) não têm onde
rodar. E o log que existe (`access_audit_log`) é write-only na prática: sem leitura por
papel, sem export, retenção indefinida ([PENDENTE-ASESOR] na migration 0010).

### Menor fatia executável seguinte

**Persistir e ligar o domínio existente a um produtor real** (M34-1 mínimo): migration no slot
da fila criando `audit_log` (coproperty_id, seq, actor_type/id, action, entity_ref,
before/after jsonb, occurred_at, prev_hash, hash; único coproperty+seq; RLS
`TO gestiaph_app`; grants só SELECT/INSERT + trigger append-only, espelhando `0010`),
writer transacional `modules/audit-trail/store.ts` que usa `appendAuditEntry` com lock por
tenant (advisory lock ou `SELECT ... FOR UPDATE` da cabeça da cadeia), ligado a **um** ato
real de alto valor já existente — publicar coeficiente (M1) ou aceitar convite (M2) — na mesma
transação do ato, + `GET /v1/audit/entries` somente leitura para revisor_fiscal/
platform_compliance com export via `buildAuditorExport` e contrato em
`packages/contracts/src/audit.ts`. Aceite: T-1/T-2 da spec em Postgres (UPDATE/DELETE negados
ao papel da API; adulterar linha quebra `verifyChain`). Checklist/conflito/ROPA (M34-3..5)
vêm depois; sem a trilha, eles não têm onde registrar.

---

## Cruzamentos do bloco (o que trava o quê)

1. **M73 desligado trava M74 e qualquer projeção** (M75 analytics, Wi-Fi de reserva já
   escrito). É a maior alavanca do bloco: uma fatia de wiring destrava consumidores já prontos.
2. **M1 sem vínculo pessoa↔unidade trava o residente real** (polls, chamadas, reservas por
   unidade leem `unit_membership` que só o seed escreve).
3. **M2 sem revogação de membership** é risco operacional de offboarding; o drift de
   `supervisor_seguridad` é bug de produção hoje (convite quebra), não dívida teórica.
4. **M34 sem `audit_log`** deixa M1/M2 sem a auditoria que as próprias specs exigem
   (M1 RN-7, M2 T-6 parcial) e o revisor fiscal sem export.
5. Specs de M2/M34 e catálogo M73/M74 precisam de atualização no mesmo PR de cada fatia
   (doc viva, regra do `AGENTS.md` do repo); hoje elas descrevem um estado anterior ao código.
