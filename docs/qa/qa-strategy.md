# QA Strategy — GestiaPH

**Author**: QA GestiaPH (agent-7b85e3a4-ed85-484c-81db-0ad5b4431071)
**Phase**: Reading & evaluation only — no test execution without Carlos order
**Date**: 2026-12-15

## 1. Overview

GestiaPH is a SaaS multi-tenant property management system (copropiedades) targeting the Colombian market initially. The stack is:

- **API**: Bun + Elysia (TypeScript), PostgreSQL with Row-Level Security (RLS)
- **Web portal**: Vite + React
- **Marketing**: Astro
- **Contracts**: Zod schemas in `packages/contracts`
- **Database**: Drizzle ORM, migrations managed via Bun

The QA strategy centers on **tenant isolation**, **cross-tenant data integrity**, and **spec compliance**. The acceptance criteria are defined in `.claude/agents/qa-engineer.md` and `.claude/agents/qa-spec.md`.

## 2. Acceptance Criteria for PR Merging

Per `.claude/agents/qa-engineer.md`, a module PR is APPROVED only when all of the following pass:

| # | Criterion | Details |
|---|-----------|---------|
| 1 | `bun test` API green with `TEST_DATABASE_URL` (Postgres real) | Baseline: 695 passing tests (as of 2026-12-10). No regression vs baseline. |
| 2 | Every spec T-n covered by a test named with the same identifier | Each `RN-<n>` in the spec must have a corresponding `T-<n>` test. |
| 3 | Cross-tenant isolation | Dados de A não aparecem nem podem ser gravados sob B, em rota e em tabela. |
| 4 | Typecheck clean | `bun run typecheck:web` and `tsc` (API) green. `docs:check` and `db:check-journal` green when migration involved. |
| 5 | Mutation testing when possible | A deliberate regression must bring down the test. |

**Output**: `APROVADO` or `BLOQUEADO`, with list of missing tests and the exact command to reproduce any failure.

## 3. QA Specification Checklist (qa-spec.md)

Before a spec moves forward, the following must be verified (each item: "passa", "falha", or "não se aplica, com motivo"):

1. All 15 sections exist and are filled (search for `TBD`, `a definir`, `MVP`, `fase` without `D-<n>`).
2. Every `US-<n>` has at least one `RN-<n>` and one `T-<n>`.
3. Every `T-<n>` states which defect it would catch (tenant leakage, idempotency broken, invalid permission, wrong monetary value, wrong legal deadline, invalid state). A test that only checks "responds 200" does NOT count.
4. Isolation: every tenant table has a tenant key and cross-tenant test listed.
5. Money: values in `amount_minor`, currency and rounding declared; `Idempotency-Key` on writes.
6. Events: producer, consumers and delivery (outbox or MQTT) declared. No event = no testable integration.
7. Evidence state (`real`, `parcial`, `fixture`, `spec-only`) matches what's in the repo (grep/ls the paths and confirm existence).
8. Gates `G-*` from section 2 match `docs/programa/gates/decisoes-autonomas.md`. If divergent, the canonical record prevails; point the divergence.
9. Jurisdiction: `CO` declared; legal rules with `[PENDENTE-ASESOR]` or official source.
10. Backlog (section 15) has IDs, epic and gate dependency, and covers all stories.

**Output**: A review report at `docs/revisao/2026-12-11-qa-spec-<slug>.md` with verdict (`APROVADO`, `APROVADO COM RESSALVAS`, or `BLOQUEADO`), checklist results, and the actual commands executed.

## 4. Current Test State Evaluation

### 4.1 Test File Counts (as of 2026-12-15)

| Category | File Count |
|---|---|
| Total `.test.ts`/`.test.tsx` in repo (excl. node_modules) | 1,177 |
| API app tests (`apps/api/src/`) | 343 |
| Module-level tests (`apps/api/src/modules/`) | 964 |
| Tenant/cross-tenant tests (`apps/api/src/tenant/`) | 31 |
| E2e tests (Playwright) | Configured in `playwright.config.ts` |

> **Note**: The "534 test files" referenced by Carlos likely refers to a subset — possibly the non-tenant, non-cross-tenant unit and integration tests, or a historical count. The current count is 1,177 total.

### 4.2 Test Coverage by Area (top modules by test count)

| Module | Test Files | Focus |
|---|---|---|
| `tenant/` | 31 | RLS isolation, cross-tenant probes, tenant-specific guards |
| `operations/` | ~80 | PQRS, reservations, visitor management, SAC |
| `platform/` | ~30 | Clients, onboarding, billing, sales |
| `fraud/` | ~15 | Fraud detection, AI decision, rules |
| `cartera/` | ~10 | Accounts receivable, Wompi integration |
| `pagos/` | ~5 | Payments, splits, intents |
| `intranet/` | ~20 | Posts, events, cursor, tenant isolation |
| `documents/` | ~10 | S3 storage, DB, rules, S3 storage |
| `procurement/` | ~15 | Vendor bids, contracts, integrity |
| `ai/` | ~10 | AI contracts, decision support, RLS |
| `wifi/` | ~15 | NAS, credentials, policies, tenant isolation |
| `finance/` / `fiscal/` | ~20 | Journal, providers, DIAN, habilitacion |
| `compliance/` | ~10 | Audit logs, checkpoints, SSRF |

### 4.3 Key Observations

| Observation | Detail |
|---|---|
| **Tenant RLS is pervasive** | Nearly every module has an `*-rls.test.ts` file. The `tenant/` directory alone has 31 files focusing on Row-Level Security across all major tables. |
| **Cross-tenant probes are data-driven** | `cross-tenant-rls.test.ts` uses a probe suite (`defineProbeSuite`) that iterates over `PROBES` entries, seeding one row per table for two coproperties (A and B) and asserting that tenant A cannot read/write/move B's rows. Tables without explicit probes are covered by `GENERIC_COVERAGE_ALLOW` reasons or `SEEDED_TABLES`. |
| **Mutation testing not yet configured** | Criterion #5 (mutation testing) from qa-engineer.md is noted as "quando possível" — no mutation testing framework (e.g., `bun:mutate`) is currently in the repo. This could be a future improvement. |
| **Baseline test count** | The last run (`test-results/.last-run.json`) shows status "passed" with 0 failed tests, but this likely runs with `DB_TESTS` env var unset (skipping DB-dependent tests). The baseline of 695 passing tests (2026-12-10) requires `TEST_DATABASE_URL`. |
| **59 uncommitted changes** | The repo has 59 unstaged/modified files from another contributor. Per instructions, I must NOT modify, pull, commit, or delete any of these. They are not my changes to manage. |
| **E2e pipeline** | `bun run test:e2e` runs Playwright tests (`playwright test --trace off`). Separate config exists for marketing (`playwright.marketing.config.ts`). The full `verify` pipeline includes E2e but also db checks, docs, graphify, typecheck, build, and compose build — all of which require appropriate infra. |

## 5. Recommended QA Workflow for PRs

### 5.1 Local PR Validation (before pushing)

```bash
# 1. Ensure brain is bootstrapped
bun run brain:bootstrap

# 2. Run graphify check (code exploration guard)
bun run graphify:check

# 3. Run API tests with real Postgres
TEST_DATABASE_URL="postgres://..." bun run --cwd apps/api test

# 4. Typecheck
bun run typecheck:web
npx tsc --noEmit --project apps/api/tsconfig.json

# 5. Docs check
bun run docs:check

# 6. Migration journal check (if migration included)
bun run db:check-journal

# 7. Contracts
bun run test:contracts
```

### 5.2 Spec Review Workflow

1. Open the spec in `docs/specs/modulos/` or `docs/specs/propostas/`.
2. Run the qa-spec checklist (items 1–10 above).
3. Generate the review markdown at `docs/revisao/2026-12-11-qa-spec-<slug>.md`.
4. If any item is "falha" or "não se aplica, com motivo", note it in the review and escalate to the spec writer or CPO as appropriate.

### 5.3 E2e Considerations

- E2e tests require Playwright browsers installed (`playwright install`).
- The full `verify` script runs E2e last; running it locally requires Docker (for Postgres/MQTT) and browsers.
- For quick validation, `bun run test:api` with `TEST_DATABASE_URL` set is the fastest path.

## 6. Risks & Known Issues

| Risk | Impact | Mitigation |
|---|---|---|
| **Uncommitted changes (59 files)** | May contain breaking changes or half-finished work. | Do not touch. Wait for Carlos/Julio to integrate or resolve. |
| **No mutation testing** | Criterion #5 from qa-engineer.md is aspirational. | Track as a future improvement; do not block PR merges until implemented. |
| **Baseline drift** | The 695-pass baseline (2026-12-10) may shift if new modules/tests are added. | Update baseline in `qa-engineer.md` only with Carlos's authorization. |
| **Cross-tenant probe coverage** | `GENERIC_COVERAGE_ALLOW` lists many tables as "covered by other suites" — if those suites are removed, coverage gaps appear. | Ensure probe coverage is maintained when refactoring modules. |
| **Docker-dependent tests** | `bun run verify` and E2e require Docker for Postgres/MQTT. | Run `bun run test:api` locally with `TEST_DATABASE_URL` for faster feedback. |

## 7. Next Steps (awaiting Carlos)

1. Carlos to confirm whether the "534 test files" count refers to a specific subset and whether the baseline should be updated.
2. Carlos to authorize running `bun run test:api` with `TEST_DATABASE_URL` to validate the current state.
3. Carlos to decide on mutation testing implementation (criterion #5).
4. Begin spec reviews per the qa-spec checklist, starting with the highest-priority modules (tenant, operations, fraud).

---
*This strategy was generated in "reading only" mode per Carlos's instructions. No test suites were executed. Evidence is based on codebase analysis: file counts, directory structure, and existing test patterns.*