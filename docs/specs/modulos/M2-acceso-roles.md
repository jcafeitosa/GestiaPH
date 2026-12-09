# M2 Acceso y roles: spec técnica
Status: `parcial`. Evidência: autenticação Better Auth e guard de tenant existem; RLS e membership em produção não estão comprovados por teste executado; tenant de desenvolvimento é fixture em memória.

Gates:
- G-TENANT: `abierto` (`docs/programa/critico-consolidado.md:80`; l.25 registra `en progreso`, conflito). Bloqueia GA E1–E6. Falta RLS Postgres integrado e prefixo Redis/MQTT.
- G-STAGING: `abierto` (l.81). Bloqueia auth em produção.

Fontes:
- [catálogo de módulos](../../programa/catalogo-modulos.md) (linha M2: l.28; épica E0: l.98)
- [personas consejo y RBAC](../../product/personas-consejo-roles-rbac.md)
- [ADR-001 multi-tenant RLS](../../architecture/adr/ADR-001-multi-tenant-rls.md)
- [blueprint tenant RLS](../../architecture/blueprint-tenant-rls.md)
- [critico consolidado](../../programa/critico-consolidado.md)

Caminhos de código abaixo são relativos à raiz do repo.

## Escopo
Entra: autenticação por e-mail e senha (Better Auth), sessão, membership usuário×copropiedad, roles por copropiedad, guard de tenant, RLS e listagem/seleção de copropiedad ativa.

Não entra nesta spec: SSO, MFA, convites e gestão de membership por UI, roles de plataforma L0 (G-PLATFORM-ADMIN), OAuth Google (M38).

Público: todos os perfis do catálogo (P-ADM, P-COP, P-CON, P-RES, P-AUTO, P-PLT). Shell: transversal (DB-A a DB-F).

## Atores e permissões
Roles reais em `apps/api/src/auth/roles.ts:6-20`: `platform_operator`, `director`, `admin_ph`, `accountant`, `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`, `revisor_fiscal`, `porteria`, `staff`, `residente`, `copropietario`.

Listas de acesso: `COUNCIL_SHELL_ROLES` (l.25), `FISCAL_OVERSIGHT_ROLES` (l.32), `hasAnyRole` e `hasCouncilShellAccess` (l.45).

Mapeamento: não há tabela P-* → role no repo. Mapeamentos prováveis (inferência) são P-ADM → `admin_ph`/`director`, P-COP → `copropietario`, P-RES → `residente`. O mapa cita `superadmin` e `legal_ops_l1` (`docs/programa/mapa-dashboards-completo.md:42,46`), que não existem em `roles.ts`.

RBAC real: a verificação de role é feita em cada handler, não no guard. Exemplo: `apps/api/src/modules/council/handlers.ts:25-31`.

RBAC planejado (não implementado): matriz CRUD por âmbito L1/L2 (M38) e roles L0 separadas com rota `/platform`.

Rotas de shell no web: `/admin` e `/consejo` existem (`apps/web/src/App.tsx:58,68`). `/director` e `/platform` não existem.

## Capacidades
1. Login e sessão por `/api/auth/*` (Better Auth), sessão de 7 dias (`apps/api/src/auth/auth.ts:17`).
2. Listar memberships do usuário autenticado: `GET /v1/session/memberships` (`apps/api/src/app.ts:117`).
3. Definir copropiedad ativa: `POST /v1/session/active-coproperty`, `coproperty_id` UUID v4 (`packages/contracts/src/tenant.ts:3-5`; `apps/api/src/tenant/routes.ts:28`).
4. Sem sessão, responde 401 `unauthenticated` (`apps/api/src/tenant/errors.ts:13-17`; `apps/api/src/auth/session.ts:4-12`).
5. Sem header `X-Coproperty-Id`, responde 400 `missing_coproperty_id` (`apps/api/src/tenant/errors.ts:2-7`).
6. Header inválido (não UUID v4) responde 400 `invalid_coproperty_id` (`errors.ts:8-12`; `apps/api/src/tenant/auth-dev.ts:23`).
7. Usuário sem membership na copropiedad responde 403 `forbidden_coproperty` (`apps/api/src/tenant/guard.ts:10-59`).
8. Sem contexto de tenant, nenhuma linha de `coproperties`, `memberships` ou `management_companies` é visível (fail closed) (`apps/api/src/db/schema.ts:5-6`, políticas em l.19-25, 40-46, 67-79).
9. Handler de dashboard do council aplica a lista de roles e responde 403 `forbidden_role` (`apps/api/src/modules/council/handlers.ts:25-31`).
10. Verificação de e-mail: NÃO implementada. `requireEmailVerification: false` (`apps/api/src/auth/auth.ts:14`).

## Modelo de dados
- Auth (Better Auth, `apps/api/src/db/auth-schema.ts`): `user` (l.4), `session` (l.16), `account` (l.35), `verification` (l.59). Migration `apps/api/db/migrations/0000_better_auth_core.sql`.
- Tenant (`apps/api/src/db/schema.ts`): `management_companies` (l.11; só `legal_name`, `created_at`), `coproperties` (l.29), `memberships` (l.50; PK `user_id`+`coproperty_id`; `roles text[]`).
- RLS: migration `apps/api/db/migrations/0001_tenant_rls.sql` (ENABLE RLS, policies `coproperties_tenant_isolation`, `management_companies_tenant_isolation`, `memberships_self_select`, `memberships_tenant_isolation`, role `gestiaph_app` NOLOGIN). Está no `meta/_journal.json` (tag `0001_tenant_rls`).
- `apps/api/db/migrations/0001_tenant_rls_skeleton.sql` existe no diretório mas não está no journal. Não é aplicado por `drizzle` e deve ser tratado como rascunho.
- Fixture em memória, sem tabela: `apps/api/src/tenant/dev-store.ts:1-91` (IDs DEV_*, 6 usuários, `activeSessions` Map).

## API e contratos
Rotas reais (`apps/api/src/app.ts`):
- `GET /health` (l.60), `GET /v1/dev/auth-status` (l.61)
- `GET /v1/session/memberships` (l.117), `POST /v1/session/active-coproperty` (l.120)
- `GET /v1/tenant/ping` (l.123; RLS readback em `apps/api/src/tenant/routes.ts:70-84`)
- `ALL /api/auth/*` (Better Auth, l.177), `GET /v1/me` (l.178)

Contratos: `packages/contracts/src/tenant.ts` (apenas `activeCopropertyBodySchema`). Erros: `apps/api/src/tenant/errors.ts`.

Não implementado: rotas de convite, remoção de membership, troca de role, `/v1/platform/*`.

## Integrações e eventos
- Better Auth com `drizzleAdapter` Postgres (`apps/api/src/auth/auth.ts:1-36`).
- OpenBot/MCP reutiliza memberships via `apps/api/src/integrations/openbot/memberships.ts` (`listMembershipsForUser`).
- Eventos de auditoria de login ou de acesso cross-tenant: não implementados (sem referência a audit em `apps/api/src/auth` e `apps/api/src/tenant`).

## Estado real no repo (evidência)
- Existe: Better Auth (`apps/api/src/auth/auth.ts`), roles (`roles.ts:6-20`), guard (`tenant/guard.ts`), RLS migration (`db/migrations/0001_tenant_rls.sql`), policies (`db/schema.ts`).
- Testes: `apps/api/src/tenant/tenant-guard.test.ts` (fixture, cross-tenant 403); `apps/api/src/tenant/tenant-rls.test.ts`: suite `describe.skipIf(!TEST_DATABASE_URL)` (l.9-11), ou seja, não roda por padrão.
- Fixture: `dev-store.ts` é o caminho ativo quando `GESTIAPH_E0_DEV_AUTH=1` (`tenant/auth-dev.ts:5-21`).
- Seed: `apps/api/src/db/seed.ts` cria 2 copropiedades e 2 usuários, ambos `copropietario`, com `SEED_DEV_PASSWORD` (l.16-18, 46-47).
- Não implementado: verificação de e-mail, MFA, SSO, convites, rotas L0.

## Critérios de aceite para desenvolvimento
1. `tenant-rls.test.ts` executa em CI com `TEST_DATABASE_URL` e prova: contexto da copropiedade A não lê B; insert de membership em B falha; sem contexto retorna zero linhas.
2. `GET /v1/tenant/ping` com header de B e membership só em A retorna 403 sem vazar dados (teste existente em `tenant-guard.test.ts`).
3. Com `requireEmailVerification: true`, login sem e-mail verificado é recusado (teste de auth).
4. Cada handler que protege dados por role tem teste de 403 para usuário sem role da lista.
5. Fixture (`dev-store`) não é usado quando `GESTIAPH_E0_DEV_AUTH` não está definido (teste de guard).

## Riscos e dependências
1. G-TENANT aberto e suite RLS não roda por padrão (`tenant-rls.test.ts:9`).
2. Fixture em memória pode ser confundido com produto pronto (`dev-store.ts`).
3. E-mail não verificado (`auth.ts:14`), risco de conta falsa em membership.
4. Mapeamento P-* → roles não documentado; `superadmin` e `legal_ops_l1` do mapa sem código.
5. Migration skeleton fora do journal pode divergir da real.

## Fora de escopo nesta fase
SSO, MFA, convites, remoção de membership, roles L0 (`platform_operator` existe em `roles.ts:7` sem rota), OAuth Google (M38), desktop login (M40).

## Backlog
- M2-1 Rodar `tenant-rls.test.ts` em CI com Postgres de teste. E0. Depende de G-TENANT.
- M2-2 Substituir `dev-store` por memberships do banco em dev/staging. E0. Depende de G-STAGING.
- M2-3 Ativar verificação de e-mail e testar login recusado. E0. Sem gate formal; decisão CTO.
- M2-4 Documentar e testar mapa P-* → roles. E0. Depende de G-TENANT.
- M2-5 Convite e remoção de membership com auditoria. E1. Depende de G-TENANT e G-COMPLIANCE-AUDIT.
- M2-6 Roles L0 e rotas `/v1/platform/*` separadas. E1+. Depende de G-PLATFORM-ADMIN.
- M2-7 Prefixo de tenant em Redis e MQTT. E0. Depende de G-TENANT.
- M2-8 Remover ou marcar `0001_tenant_rls_skeleton.sql` como não aplicado. E0. Sem gate.
