# ADR-001: Multi-tenant e Row Level Security

## ADR-001: Multi-tenant authentication and Row Level Security

**Status:** accepted (decision locked)  
**Implementation:** in progress (gate 4 autorizado 2026-12-08) — [acta-gate-4-e0-codigo.md](../../programa/acta-gate-4-e0-codigo.md)  
**Date:** 2026-12-08  
**Deciders:** CTO debate, CEO program

### Context

GestiaPH is **administradora-first** multi-tenant SaaS (Colombia): each **copropiedad** is a tenant (`coproperty_id`). A **management company** (`management_company_id`) may operate many copropiedades. Cross-tenant data leakage is unacceptable.

Debate: [debate-cto.md](../../programa/debates/debate-cto.md) round 1. Stack: Better Auth + Elysia + Drizzle + PostgreSQL ([stack-catalog](../../engineering/stack-catalog.md)).

### Decision

#### Authentication

- **Better Auth** on the API.
- Sessions: **HTTP-only** cookies, rotating refresh.
- Global user; **memberships and roles per copropiedad**: `admin_ph`, `porteria`, `copropietario`, `residente`.
- JWT/session carries `user_id` and membership scope (`management_company_id`, allowed `coproperty_id[]`).

#### Tenant context

- Mandatory header `X-Coproperty-Id` on domain routes (active copropiedad).
- Middleware validates membership **before** opening a transaction with RLS context.
- Switch active copropiedad: `POST /v1/session/active-coproperty` + audit; UI selector «Copropiedad activa».
- Each API request runs `SET LOCAL app.coproperty_id` and `SET LOCAL app.management_company_id` before queries.

#### Row Level Security (PostgreSQL)

- Policy per table with `coproperty_id`:

  `USING (coproperty_id = current_setting('app.coproperty_id', true)::uuid)`

- Tables without `coproperty_id`: global catalogs and pure auth identity tables only — listed in initial migration.
- **RLS** on all domain tables; service role only for internal jobs with explicit tenant context or narrowly scoped workers.

#### Jobs and async workers

- No shared pool connection without tenant context.
- Async jobs: dedicated connection with explicit `SET` or service role bounded per tenant.

#### UI copy (es-CO example)

«No tienes permiso para ver esta copropiedad. Solicita acceso al administrador.»

### Consequences
| Positive | Negative |
| --- | --- |
| Defense in depth (app + DB) | Every new table needs RLS + PR checklist |
| Aligns with Better Auth + Drizzle | Misconfigured jobs = leakage risk |
| Automated cross-tenant leak tests in CI | Small latency overhead per `SET LOCAL` |

Administradora consolidated reporting: controlled `SECURITY DEFINER` functions or aggregated views — not bypassing RLS in ad hoc queries.

### Implementation (when gate opens)

- Drizzle migrations including RLS policies.
- Integration test: two users, two `coproperty_id`, zero cross rows.
- Optional OpenKnowledge mirror: `brain/adr/ADR-001-multi-tenant-rls.md` (local).

### References

- [overview.md](../overview.md)
- [blueprint-desenvolvimento.md](../blueprint-desenvolvimento.md)
- [critico-consolidado.md](../../programa/critico-consolidado.md) — spike evidence still required in E0

**Status:** proposed  
**Data:** 2026-12-09

## Contexto

GestiaPH é **administradora-first**: um `management_company_id` gerencia N `coproperty_id`. Isolamento deve ser enforced no banco, não só na UI.

## Decisão

- JWT (Better Auth) carrega `user_id` + memberships (`management_company_id`, lista `coproperty_id[]`).
- Cada request API define `SET LOCAL app.coproperty_id` / `app.management_company_id` antes de queries.
- **RLS** em PostgreSQL em todas as tabelas de domínio; service role só para jobs internos.
- Header ou rota: escopo ativo `coproperty_id` para admin multi-conjunto.

## Consequências

- (+) Defense in depth; auditoria alinhada a enterprise.
- (−) Migrations e testes devem sempre setar contexto RLS.
- (−) Relatórios consolidados administradora usam função `SECURITY DEFINER` controlada ou views agregadas.

## Crítico (rodada 5)

- **Risco:** esquecer RLS em nova tabela = vazamento cross-tenant — checklist em PR template.
- **Evidência:** spike Better Auth + Drizzle RLS ainda não executado.
- **Veredicto:** seguir; spike obrigatório em E0.
