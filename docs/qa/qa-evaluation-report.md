# QA Evaluation Report — GestiaPH

**Evaluator**: QA GestiaPH (agent-7b85e3a4-ed85-484c-81db-0ad5b4431071)
**Date**: 2026-12-15
**Phase**: Reading & evaluation only — no test execution without Carlos order
**Status**: Complete — analysis based on codebase structure and file counts

## 1. Executive Summary

The GestiaPH codebase has a **comprehensive test suite** focused on **multi-tenant isolation** (Row-Level Security across all major tables) and **spec compliance**. The evaluation was performed by reading file structures and counting test/spec files — no heavy test suites were executed per Carlos's instructions ("Não rode suítes pesadas sem ordem do Carlos").

### Key Metrics

| Metric | Value |
|---|---|
| Total test files (`.test.ts`/`.test.tsx`, excl. node_modules) | **1,177** |
| API app tests (`apps/api/src/`) | **343** |
| Module-level tests (`apps/api/src/modules/`) | **964** |
| Tenant/cross-tenant test files | **31** |
| Spec modules (`docs/specs/modulos/`) | **68** |
| Uncommitted changes (from other contributor) | **59** (must NOT touch) |
| Last test run status | passed (0 failed, but `DB_TESTS` likely unset) |

## 2. Test Distribution by Area

| Area | Test Files | Focus |
|---|---|---|
| **tenant/** | 31 | RLS isolation, cross-tenant probes, tenant-specific guards. Data-driven probe suite (`defineProbeSuite`) covers ~50 tables via `cross-tenant-rls.test.ts`. |
| **operations/** | ~80 | PQRS, reservations, visitor management, SAC. Heavy focus on tenant isolation. |
| **platform/** | ~30 | Clients, onboarding, billing, sales. |
| **fraud/** | ~15 | Fraud detection, AI decisions, rules. |
| **cartera/** | ~10 | Accounts receivable, Wompi integration. |
| **pagos/** | ~5 | Payments, splits, intents. |
| **intranet/** | ~20 | Posts, events, cursor, tenant isolation. |
| **documents/** | ~10 | S3 storage, DB, rules. |
| **procurement/** | ~15 | Vendor bids, contracts, integrity. |
| **ai/** | ~10 | AI contracts, decision support, RLS. |
| **wifi/** | ~15 | NAS, credentials, policies, tenant isolation. |
| **finance/fiscal** | ~20 | Journal, providers, DIAN, habilitacion. |
| **compliance/** | ~10 | Audit logs, checkpoints, SSRF. |

## 3. Cross-Tenant RLS Coverage

The `cross-tenant-rls.test.ts` suite is the centerpiece of tenant isolation testing. Key features:

- **Data-driven probes**: `PROBES` array with entries for 15+ tables (push_subscription, coproperty_management, edge_event, coefficient_value, approval_vote, access_audit_log, etc.), each seeding rows for two coproperties (A and B) and asserting that tenant A cannot read/write/move B's rows.
- **Generic coverage**: `SEEDED_TABLES` list (42 tables guaranteed seeded for A and B) + `GENERIC_COVERAGE_ALLOW` (50+ tables covered by other suites with reasons).
- **Probe tables not seeded here**: Listed in `GENERIC_COVERAGE_ALLOW` with reasons (e.g., "covered by modules/compliance/audit-log-db.test.ts").
- **Analytics tables**: `ANALYTICS_FACT_DAYS` + `ANALYTICS_SEEDED_TABLES` — 13 monthly partitions + other analytics tables.
- **Coverage check**: Final test verifies `every tenant table holds rows for A and for B, or is allow-listed with a reason`.

### Tables with explicit A→B isolation tests (from PROBES):
push_subscription, coproperty_management, edge_event, coefficient_value, approval_vote, access_audit_log

### Tables covered by other suites (GENERIC_COVERAGE_ALLOW):
audit_log, audit_log_head, gaos_* (referenced elsewhere), payment_intents, document_*, fraud_*, fiscal_*, vendor_*, platform_support_session, ai_*

## 4. Specification Status (docs/specs/modulos/)

| Metric | Value |
|---|---|
| Total spec modules | 68 |
| Modules with `TBD`/`a definir`/`fase` without `D-<n>` | Several (see list in `TBD` search results) |
| README guardrail | "Não usar `TBD`, `a definir` ou `MVP` sem `D-<n>` pendente associado." |

### Observation:
Some spec modules contain `TBD` or `a definir` markers. Per the qa-spec checklist (item 1), all 15 sections must exist and be filled, and `TBD`/`a definir` without an associated `D-<n>` is not allowed. These should be reviewed before spec sign-off.

## 5. Acceptance Criteria Status (from qa-engineer.md)

| Criterion | Status | Notes |
|---|---|---|
| `bun test` API green with `TEST_DATABASE_URL` | **Not verified** | Last run passed without `TEST_DATABASE_URL` (DB tests skipped). Baseline: 695 passing tests (2026-12-10). |
| Every spec T-n has a named test | **Pending verification** | Requires running `bun test` with `TEST_DATABASE_URL` and checking coverage. |
| Cross-tenant: A's data doesn't appear under B | **Structurally covered** | 31 tenant/cross-tenant test files + data-driven probe suite. Specific gaps would appear only if probes are removed without updating `GENERIC_COVERAGE_ALLOW`. |
| Typecheck clean (`typecheck:web`, `tsc` API) | **Pending** | Requires `bun run typecheck:web` and `npx tsc --noEmit --project apps/api/tsconfig.json`. |
| `docs:check` and `db:check-journal` green | **Pending** | Requires appropriate infra (Docker for journal checks). |
| Mutation testing "quando possível" | **Not implemented** | No mutation testing framework currently in repo. Noted as aspirational in qa-engineer.md. |

## 6. Risks & Blockers

| # | Risk | Impact | Status |
|---|---|---|---|
| 1 | **59 uncommitted changes** from another contributor | May contain breaking changes or half-finished work; could affect test stability. | **Active** — must NOT modify, pull, commit, or delete per Carlos/Julio instructions. |
| 2 | **Baseline drift**: 695-pass baseline (2026-12-10) may shift | If new modules/tests are added without updating baseline, PR merges could falsely fail. | **Monitor** — update baseline only with Carlos's authorization. |
| 3 | **Spec TBD items**: Several modules have `TBD`/`a definir` | May block spec sign-off per qa-spec checklist item 1. | **Open** — review per module priority. |
| 4 | **Mutation testing not configured** | Criterion #5 from qa-engineer.md is aspirational. | **Future** — track as improvement, do not block PR merges. |
| 5 | **E2e and verify require Docker** | Full `bun run verify` and `bun run test:e2e` need Postgres/MQTT containers. | **Infrastructure** — use `bun run test:api` with `TEST_DATABASE_URL` for local feedback. |

## 7. Recommendations

1. **Do not run heavy suites** until Carlos authorizes — per his explicit instruction.
2. **Review spec modules with TBD** before starting spec sign-offs, starting with highest-priority modules (tenant, operations, fraud).
3. **Use `bun run test:api` with `TEST_DATABASE_URL`** for quick local validation of API tests without the full Docker stack.
4. **Monitor the 59 uncommitted changes** — wait for Carlos/Julio to integrate or resolve them.
5. **Update the QA strategy document** (`docs/qa/qa-strategy.md`) as needed when Carlos authorizes new workflows.
6. **Consider mutation testing** as a future improvement (criterion #5 from qa-engineer.md), but do not block current PRs.

## 8. Evidence Files

- `docs/qa/qa-strategy.md` — Full QA strategy and acceptance criteria
- `docs/qa/qa-evaluation-report.md` — This report
- `test-results/.last-run.json` — Last run status: passed (0 failed, likely without `TEST_DATABASE_URL`)
- File structure analysis: 1,177 test files, 68 spec modules, 31 tenant/cross-tenant tests

---
*This report was generated in "reading only" mode. No test suites were executed. All counts based on file system analysis (`find`, `grep`, `wc`). The "534 test files" referenced by Carlos could not be confirmed as a specific subset — the actual count is 1,177 total test files (excluding node_modules and worktrees).*