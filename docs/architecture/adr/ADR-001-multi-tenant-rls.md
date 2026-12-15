# ADR-001: Multi-tenant e Row Level Security

## ADR-001: Multi-tenant authentication and Row Level Security

**Status:** accepted (decision locked) — implementação condicionada a E0 + CI (acta-adr-aceite-documental)  
**Implementation:** in progress (gate 4 autorizado 2026-12-08) — [acta-gate-4-e0-codigo.md](../../archive/2026-12/programa/acta-gate-4-e0-codigo.md)  
**Date:** 2026-12-08  
**Deciders:** CTO debate, CEO program

### Context

GestiaPH is **administradora-first** multi-tenant SaaS (Colombia): each **copropiedad** is a tenant (`coproperty_id`). A **management company** (`management_company_id`) may operate many copropiedades. Cross-tenant data leakage is unacceptable.

Debate: [debate-cto.md](../../archive/2026-12/programa/debates/debate-cto.md) round 1. Stack: Better Auth + Elysia + Drizzle + PostgreSQL ([stack-catalog](../../engineering/stack-catalog.md)).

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
- [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) — spike evidence still required in E0
### Revisão crítica (rodada 5)

- **Risco:** esquecer RLS em nova tabela = vazamento cross-tenant — checklist em PR template.
- **Evidência:** spike Better Auth + Drizzle RLS ainda não executado.
- **Veredicto:** seguir; spike obrigatório em E0.

### Delta (2026-12-10)

- Fluxos de autenticação (verificação de email, reset de senha, convite, seleção de copropriedade e bypass de dev restrito) estão em [ADR-025](ADR-025-better-auth-ponta-a-ponta.md). O modelo de memberships com RLS deste ADR não muda.

### Delta (2026-12-12) — policy role: `gestiaph_app`, never `public` for new policies

Decisão do Julio, opção C híbrida do #634 (fila viva de migrations no repo, ver delta abaixo):

- **Regra imediata:** toda policy RLS nova nasce `TO gestiaph_app` (migration SQL e `schema.ts`), nunca `TO public` — `public` vale para qualquer role, e a aplicação roda como `gestiaph_app`. Exceção justificada: policies owner/definer nascem `TO gestiaph_owner`.
- **Varredura executada (2026-12-12):** migration `0108_fix_rls_policies_to_app_role` reescreveu as 170 policies estáticas `TO public` vivas após a 0107 (164 → `gestiaph_app`, 6 owner/definer → `gestiaph_owner`), mais as policies das partições de `analytics_fact_daily` via bloco dinâmico. Critério: 0 policies `roles={public}` em `public`; `USING`/`WITH CHECK` inalterados. Partições futuras de `analytics_fact_daily` nascem `TO gestiaph_app` (regra C).
- Regra operacional para agentes/PRs: seção "RLS policies" do `AGENTS.md` na raiz.

### Delta (2026-12-12, fila viva) — padrão de GUC e fonte da fila

- Exemplo de policy corrigido para o padrão fail-closed vigente:
  `USING (coproperty_id = nullif(current_setting('app.coproperty_id', true), '')::uuid)`
  `TO gestiaph_app` (regra C acima). O exemplo original sem `nullif`
  quebra com GUC vazio e não deve ser copiado.
- A fila de migrations deixou o draft #646 e mora no repo:
  [docs/engineering/banco-de-dados/fila-migrations.md](../../engineering/banco-de-dados/fila-migrations.md).
  Os turnos 0106/0107/0108 mergearam via recortes #698/#700/#701
  (originais #514/#659/#634); próximo slot 0109, ordem na fila viva.
