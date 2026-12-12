---
title: Acta — Gate 4 autorizado, início Épica E0
status: accepted
locale: pt-BR
decision_date: 2026-12-08
owner_authorization: usuario — autorizo gate 4
---

# Gate item 4 — código permitido

## Escopo E0.1 entregue (API)

| Item | Evidência |
| --- | --- |
| Framework HTTP **Elysia** | `apps/api/src/app.ts` |
| Health | `GET /health` |
| Tenant dev guard + mensagens es-CO | `apps/api/src/tenant/*` |
| `POST /v1/session/active-coproperty` | ADR-001 |
| `GET /v1/tenant/ping` | membership + header `X-Coproperty-Id` |
| `GET /v1/council/dashboard-summary` | DB-D stub; roles consejo / fiscal / admin_ph |
| Roles RBAC consejo | `apps/api/src/auth/roles.ts` |
| Teste fuga cross-tenant | `tenant-guard.test.ts` |
| SQL RLS skeleton | `apps/api/db/migrations/0001_tenant_rls_skeleton.sql` |
| Wompi rotas existentes | mantidas sob `/v1` |

## E0.2 — em progresso (2026-12-08)

| Item | Estado | Evidência |
| --- | --- | --- |
| Better Auth | **OK** | `apps/api/src/auth/auth.ts`, `apps/api/src/db/auth-schema.ts`, rotas `/api/auth/*` |
| Drizzle schema tenant | **OK** | `apps/api/src/db/schema.ts`, `apps/api/db/migrations/0001_tenant_rls.sql` |
| `SET LOCAL` RLS no request | **OK** | `apps/api/src/tenant/rls.ts` (`SET LOCAL ROLE gestiaph_app` + `app.*`); teste `tenant-rls.test.ts` |
| Guard produção (session + DB membership) | **OK** | `apps/api/src/tenant/guard.ts`; smoke `/v1/tenant/ping` 401/403/200 |
| Testes cross-tenant (CI) | **OK** | `tenant-guard.test.ts` — `npm run test:api` |
| Migrations Better Auth + seed | **OK** | `0000_better_auth_core.sql`, `0001_tenant_rls.sql`; `apps/api/src/db/seed.ts` (`SEED_DEV_PASSWORD` obrigatória) |
| SPA `apps/web` (Vite + React) | **Entregue E0.3** | `/`, `/consejo` → `GET /v1/council/dashboard-summary`; `packages/contracts` |
| `apps/marketing` (Astro público) | **Stub E0.3** | `src/pages/index.astro` — copy interino G-LEGAL-MKT |

## E1 slice P0/P1 (2026-12-08)

| Item | Estado | Evidência |
| --- | --- | --- |
| Fixtures domínio M32/M36/M35/M44/M5/M33/M3/M4/M43 | **OK dev** | `apps/api/src/modules/domain/dev-fixtures.ts` |
| SPA subrotas consejo + admin + portería | **OK** | `apps/web/src/pages/*`, [api-slice-p0-p1](../../../engineering/api-slice-p0-p1-auditoria.md) |
| Testes integração P0/P1 | **OK** | `p0-p1-routes.test.ts` |
| Slice E2 M7/M11/M21 + PQRS routing | **OK dev** | `e2-operations-slice.test.ts` |

## Pendente E0.3+

- `packages/contracts` (Zod) + validação API — **parcial** (council + governance + finance + operations; `POST /v1/session/active-coproperty` via `@gestiaph/contracts/tenant`)
- Pool Drizzle com transação por request + RLS em Postgres real (G-TENANT cumprido em ambiente integrado)
- Job CI dedicado `G-TENANT` com Postgres service (opcional; testes unitários já bloqueiam regressão guard)

## Flags locais

`GESTIAPH_E0_DEV_AUTH=1` + headers `X-Dev-User-Id`, `X-Coproperty-Id` (apenas desenvolvimento).

Ver [ceo-orquestracao.md](ceo-orquestracao.md) item 4.