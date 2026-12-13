import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../tenant/owner-write.ts";
// M42 Agent OS core (migration 0117): tenant isolation, append-only rules, transition and release triggers on real

// Postgres. A tenant does not read, insert or move rows of another tenant. gaos_tool_calls refuses UPDATE, DELETE and
// TRUNCATE. Global kill switch rows are written only by the gestiaph_platform role; tests that write them roll back, so
// no global row is left active. Needs TEST_DATABASE_URL; skipped without it.
import { beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { Role } from "../auth/roles.ts";
import { db } from "../db/client.ts";
import {
  agentMandates,
  aiRuns,
  approvalRequests,
  killSwitch,
  platformRoleGrants,
  toolCalls,
  user,
} from "../db/schema.ts";
import { AI_RUN_STATUSES, type AiRunStatus } from "@gestiaph/contracts/agent-os";
import { RUN_TRANSITIONS, canTransition, nextToolCallHash } from "../modules/agent-os/state-machine.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA, DEV_USER_ETA } from "./dev-store.ts";
import { ownerTx } from "./owner-write.ts";
import { enterTenantContext, enterUserContext, withTenantContext, type DbTx } from "./rls.ts";
import type { TenantContext } from "./types.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

const ctxFor = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.ADMIN_PH],
});
const ctxA = ctxFor(DEV_COPROPERTY_A);
const ctxB = ctxFor(DEV_COPROPERTY_B);
/** Dedicated platform operator for the global-switch tests. DEV_USER_ALPHA/ETA stay grant-less tenant users. */
const OPERATOR_ID = randomUUID();

const HASH_A = "a".repeat(64);
const HASH_B = "b".repeat(64);

// drizzle wraps driver errors as "Failed query: ..."; the Postgres message (policy, trigger, constraint name or
// "permission denied") is in `cause`. Both are matched.
async function expectRejects(promise: PromiseLike<unknown>, pattern?: RegExp): Promise<void> {
  let caught: unknown;
  let rejected = false;
  try {
    await promise;
  } catch (err) {
    rejected = true;
    caught = err;
  }
  expect(rejected).toBe(true);
  if (!pattern) return;
  const e = caught as { message?: string; cause?: { message?: string } };
  expect(`${e.message ?? ""}\n${e.cause?.message ?? ""}`).toMatch(pattern);
}

class RollbackMarker extends Error {}

// Runs fn in one transaction and always rolls it back. Used for global kill switch rows, which cannot be released.
async function rolledBack(fn: (tx: DbTx) => Promise<void>): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      await fn(tx);
      throw new RollbackMarker("rollback");
    });
  } catch (err) {
    if (!(err instanceof RollbackMarker)) throw err;
  }
}

function newMandate(copropertyId: string, overrides: Partial<typeof agentMandates.$inferInsert> = {}) {
  return {
    copropertyId,
    agentId: randomUUID(),
    modules: ["pqrs"],
    tools: ["ledger.read"],
    valueLimitMinor: 5_000_000,
    approvedTextRef: "acta-2026-12-10#m42",
    ...overrides,
  };
}

function newRun(
  copropertyId: string,
  mandateId: string,
  agentId: string,
  overrides: Partial<typeof aiRuns.$inferInsert> = {},
) {
  return {
    copropertyId,
    mandateId,
    agentId,
    moduleCode: "pqrs",
    idempotencyKey: `run-${randomUUID()}`,
    purposeCode: "cartera_recordatorio",
    ...overrides,
  };
}

// The hash covers the link fields (nextToolCallHash). The first link has prev_hash null.
function newToolCall(copropertyId: string, aiRunId: string, seq = 1, prevHash: string | null = null) {
  const hash = nextToolCallHash({
    ai_run_id: aiRunId,
    seq,
    tool_id: "ledger.read",
    risk_class: "read",
    input_hash: HASH_A,
    output_hash: HASH_B,
    prev_hash: prevHash,
  });
  return {
    copropertyId,
    aiRunId,
    seq,
    toolId: "ledger.read",
    riskClass: "read",
    inputHash: HASH_A,
    outputHash: HASH_B,
    prevHash,
    hash,
    idempotencyKey: `call-${randomUUID()}`,
  };
}

// A mandate and a run in the given tenant, inserted as gestiaph_app inside that tenant's context.
async function seedRun(ctx: TenantContext) {
  const agentId = randomUUID();
  const [mandate] = await withTenantContext(ctx, (tx) =>
    tx.insert(agentMandates).values(newMandate(ctx.copropertyId, { agentId })).returning(),
  );
  const [run] = await withTenantContext(ctx, (tx) =>
    tx.insert(aiRuns).values(newRun(ctx.copropertyId, mandate!.id, agentId)).returning(),
  );
  return { mandate: mandate!, run: run! };
}

async function seedToolCall(ctx: TenantContext, runId: string) {
  const [call] = await withTenantContext(ctx, (tx) =>
    tx.insert(toolCalls).values(newToolCall(ctx.copropertyId, runId)).returning(),
  );
  return call!;
}

async function seedPendingApproval(ctx: TenantContext, runId: string, toolCallId: string) {
  const [approval] = await withTenantContext(ctx, (tx) =>
    tx
      .insert(approvalRequests)
      .values({
        copropertyId: ctx.copropertyId,
        aiRunId: runId,
        toolCallId,
        requestedByAgentId: randomUUID(),
        ownerUserId: DEV_USER_ALPHA,
        reasonCode: "value_over_limit",
        dueAt: new Date(Date.now() + 86_400_000),
      })
      .returning(),
  );
  return approval!;
}

describe.skipIf(!DB_TESTS)("M42 agent OS: tenant isolation and append-only (Postgres, RLS)", () => {
  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCoproperties([
        { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
        { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
      ]);
    const now = new Date();
    await db
      .insert(user)
      .values([
        { id: DEV_USER_ALPHA, name: "Prueba M42", email: `${DEV_USER_ALPHA}@test.local`, createdAt: now, updatedAt: now },
        { id: DEV_USER_ETA, name: "Prueba M42 director", email: `${DEV_USER_ETA}@test.local`, createdAt: now, updatedAt: now },
      ])
      .onConflictDoNothing();
    await db
      .insert(user)
      .values({ id: OPERATOR_ID, name: "M42 Operator", email: `${OPERATOR_ID}@test.local`, createdAt: now, updatedAt: now })
      .onConflictDoNothing();
    await db.insert(platformRoleGrants).values({ userId: OPERATOR_ID, role: Role.PLATFORM_OPERATOR }).onConflictDoNothing();
  });

  test("a mandate created in A is listed for A and invisible to B", async () => {
    const { mandate } = await seedRun(ctxA);
    const forA = await withTenantContext(ctxA, (tx) => tx.select({ id: agentMandates.id }).from(agentMandates));
    expect(forA.map((r) => r.id)).toContain(mandate.id);
    const forB = await withTenantContext(ctxB, (tx) => tx.select({ id: agentMandates.id }).from(agentMandates));
    expect(forB.map((r) => r.id)).not.toContain(mandate.id);
  });

  test("B cannot insert a mandate that names coproperty A while the context is B", async () => {
    await expectRejects(
      withTenantContext(ctxB, (tx) => tx.insert(agentMandates).values(newMandate(DEV_COPROPERTY_A))),
      /row-level security/,
    );
  });

  test("a mandate of A cannot be moved to B from A's context", async () => {
    const { mandate } = await seedRun(ctxA);
    await expectRejects(
      withTenantContext(ctxA, (tx) =>
        tx.update(agentMandates).set({ copropertyId: DEV_COPROPERTY_B }).where(eq(agentMandates.id, mandate.id)),
      ),
      /permission denied|row-level security/,
    );
  });

  test("a run of A is invisible to B, and B cannot attach a tool call to it (T-11)", async () => {
    const { run } = await seedRun(ctxA);
    const seen = await withTenantContext(ctxB, (tx) => tx.select().from(aiRuns).where(eq(aiRuns.id, run.id)));
    expect(seen).toEqual([]);
    await expectRejects(
      withTenantContext(ctxB, (tx) => tx.insert(toolCalls).values(newToolCall(DEV_COPROPERTY_B, run.id))),
    );
  });

  test("gaos_tool_calls refuses UPDATE and DELETE: the app role has no grant, the owner hits the trigger (T-5)", async () => {
    const { run } = await seedRun(ctxA);
    const call = await seedToolCall(ctxA, run.id);
    await expectRejects(
      withTenantContext(ctxA, (tx) => tx.execute(sql`update gaos_tool_calls set risk_class = 'write' where id = ${call.id}`)),
      /permission denied/,
    );
    await expectRejects(
      withTenantContext(ctxA, (tx) => tx.execute(sql`delete from gaos_tool_calls where id = ${call.id}`)),
      /permission denied/,
    );
    await expectRejects(
      ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(sql`update gaos_tool_calls set risk_class = 'write' where id = ${call.id}`)),
      /append-only/,
    );
    await expectRejects(
      ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(sql`delete from gaos_tool_calls where id = ${call.id}`)),
      /append-only/,
    );
  });

  test("gaos_tool_calls refuses TRUNCATE: no grant for the app role, and the statement trigger for the owner", async () => {
    await seedRun(ctxA);
    await expectRejects(
      withTenantContext(ctxA, (tx) => tx.execute(sql`truncate gaos_tool_calls`)),
      /permission denied/,
    );
    // gaos_approval_requests references gaos_tool_calls, so Postgres refuses TRUNCATE before the trigger runs. Without that
    // reference the owner would reach the statement trigger, which is checked in the catalog below.
    await expectRejects(
      ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(sql`truncate gaos_tool_calls`)),
      /append-only|referenced in a foreign key/,
    );
    const [trg] = await db.execute<{ tgtype: number; tgname: string }>(
      sql`select tgname, tgtype::int as tgtype from pg_trigger where tgrelid = 'gaos_tool_calls'::regclass and tgname = 'tool_calls_no_truncate'`,
    );
    // tgtype bit 5 (value 32) = TRUNCATE; bit 0 (1) = ROW, so a statement-level trigger has the bit clear.
    expect(trg?.tgname).toBe("tool_calls_no_truncate");
    expect((trg!.tgtype & 32) !== 0 && (trg!.tgtype & 1) === 0).toBe(true);
  });

  test("the first tool call of a run has prev_hash null; a later one needs it (genesis CHECK)", async () => {
    const { run } = await seedRun(ctxA);
    await expectRejects(
      withTenantContext(ctxA, (tx) => tx.insert(toolCalls).values(newToolCall(DEV_COPROPERTY_A, run.id, 1, HASH_A))),
      /tool_calls_genesis_check/,
    );
    await expectRejects(
      withTenantContext(ctxA, (tx) => tx.insert(toolCalls).values(newToolCall(DEV_COPROPERTY_A, run.id, 2, null))),
      /tool_calls_genesis_check/,
    );
    const first = await seedToolCall(ctxA, run.id);
    const second = await withTenantContext(ctxA, (tx) =>
      tx.insert(toolCalls).values(newToolCall(DEV_COPROPERTY_A, run.id, 2, first.hash)).returning(),
    );
    expect(second).toHaveLength(1);
  });

  test("ended_at on a non-terminal status violates the check", async () => {
    const agentId = randomUUID();
    const [mandate] = await withTenantContext(ctxA, (tx) =>
      tx.insert(agentMandates).values(newMandate(DEV_COPROPERTY_A, { agentId })).returning(),
    );
    await expectRejects(
      withTenantContext(ctxA, (tx) =>
        tx.insert(aiRuns).values(newRun(DEV_COPROPERTY_A, mandate!.id, agentId, { status: "running", endedAt: new Date() })),
      ),
      /ai_runs_ended_only_terminal_check/,
    );
  });

  test("a terminal status needs ended_at; a terminal status with it is accepted", async () => {
    const agentId = randomUUID();
    const [mandate] = await withTenantContext(ctxA, (tx) =>
      tx.insert(agentMandates).values(newMandate(DEV_COPROPERTY_A, { agentId })).returning(),
    );
    await expectRejects(
      withTenantContext(ctxA, (tx) =>
        tx.insert(aiRuns).values(newRun(DEV_COPROPERTY_A, mandate!.id, agentId, { status: "completed" })),
      ),
      /ai_runs_terminal_has_ended_check/,
    );
    const inserted = await withTenantContext(ctxA, (tx) =>
      tx
        .insert(aiRuns)
        .values(newRun(DEV_COPROPERTY_A, mandate!.id, agentId, { status: "completed", endedAt: new Date() }))
        .returning(),
    );
    expect(inserted).toHaveLength(1);
  });

  test("gaos_ai_runs.module_code must be lowercase snake_case", async () => {
    const { mandate } = await seedRun(ctxA);
    await expectRejects(
      withTenantContext(ctxA, (tx) =>
        tx.insert(aiRuns).values(newRun(DEV_COPROPERTY_A, mandate.id, mandate.agentId, { moduleCode: "PQRS" })),
      ),
      /ai_runs_module_code_check/,
    );
  });

  test("the app role updates only status, cost_micro_usd and ended_at of a run", async () => {
    const { run } = await seedRun(ctxA);
    await expectRejects(
      withTenantContext(ctxA, (tx) => tx.execute(sql`update gaos_ai_runs set purpose_code = 'otro' where id = ${run.id}`)),
      /permission denied/,
    );
    await expect(
      withTenantContext(ctxA, (tx) =>
        tx.execute(sql`update gaos_ai_runs set status = 'running', cost_micro_usd = 5 where id = ${run.id}`),
      ),
    ).resolves.toBeDefined();
  });

  test("gaos_ai_runs transitions follow the state machine: queued -> completed is refused; terminal is final", async () => {
    const { run } = await seedRun(ctxA);
    await expectRejects(
      withTenantContext(ctxA, (tx) =>
        tx.execute(sql`update gaos_ai_runs set status = 'completed', ended_at = now() where id = ${run.id}`),
      ),
      /transition queued -> completed is not allowed/,
    );
    await withTenantContext(ctxA, (tx) =>
      tx.execute(sql`update gaos_ai_runs set status = 'cancelled', ended_at = now() where id = ${run.id}`),
    );
    await expectRejects(
      withTenantContext(ctxA, (tx) => tx.execute(sql`update gaos_ai_runs set status = 'running' where id = ${run.id}`)),
      /terminal status cancelled is final/,
    );
  });

  test("the SQL transition table equals RUN_TRANSITIONS for every pair of statuses (Postgres)", async () => {
    const list = sql.raw(AI_RUN_STATUSES.map((s) => `'${s}'`).join(","));
    const rows = await db.execute<{ from_s: string; to_s: string; ok: boolean }>(sql`
      select f.s as from_s, t.s as to_s, gaos_run_transition_allowed(f.s, t.s) as ok
      from unnest(array[${list}]::text[]) as f(s)
      cross join unnest(array[${list}]::text[]) as t(s)
    `);
    expect(rows).toHaveLength(AI_RUN_STATUSES.length * AI_RUN_STATUSES.length);
    for (const row of rows) {
      const expected = canTransition(row.from_s as AiRunStatus, row.to_s as AiRunStatus);
      expect({ from: row.from_s, to: row.to_s, sql: row.ok }).toEqual({ from: row.from_s, to: row.to_s, sql: expected });
    }
    // The TS map has no key outside the status list.
    expect(Object.keys(RUN_TRANSITIONS).sort()).toEqual([...AI_RUN_STATUSES].sort());
  });

  test("the app role has no DELETE on mandates, runs, approvals or tool calls", async () => {
    await seedRun(ctxA);
    for (const table of ["gaos_agent_mandates", "gaos_ai_runs", "gaos_approval_requests", "gaos_tool_calls"]) {
      await expectRejects(
        withTenantContext(ctxA, (tx) => tx.execute(sql.raw(`delete from ${table}`))),
        /permission denied/,
      );
    }
  });

  test("a new approval starts pending and undecided (T-8: owner and due date required)", async () => {
    const { run } = await seedRun(ctxA);
    const call = await seedToolCall(ctxA, run.id);
    await expectRejects(
      withTenantContext(ctxA, (tx) =>
        tx.insert(approvalRequests).values({
          copropertyId: DEV_COPROPERTY_A,
          aiRunId: run.id,
          toolCallId: call.id,
          requestedByAgentId: randomUUID(),
          ownerUserId: DEV_USER_ALPHA,
          reasonCode: "value_over_limit",
          dueAt: new Date(Date.now() + 86_400_000),
          status: "approved",
        }),
      ),
      /starts pending/,
    );
    await expectRejects(
      withTenantContext(ctxA, (tx) =>
        tx.insert(approvalRequests).values({
          copropertyId: DEV_COPROPERTY_A,
          aiRunId: run.id,
          toolCallId: call.id,
          requestedByAgentId: randomUUID(),
          ownerUserId: undefined as unknown as string,
          reasonCode: "value_over_limit",
          dueAt: new Date(Date.now() + 86_400_000),
        }),
      ),
      /owner_user_id/,
    );
    await seedPendingApproval(ctxA, run.id, call.id);
    // one request per tool call: the unique (coproperty, tool_call) constraint refuses a second one
    await expectRejects(seedPendingApproval(ctxA, run.id, call.id), /approval_requests_tool_call_unique/);
  });

  test("approval: pending -> approved needs decided_by_user_id; a reason code must be snake_case", async () => {
    const { run } = await seedRun(ctxA);
    const call = await seedToolCall(ctxA, run.id);
    const approval = await seedPendingApproval(ctxA, run.id, call.id);
    await expectRejects(
      withTenantContext(ctxA, (tx) => tx.update(approvalRequests).set({ status: "approved" }).where(eq(approvalRequests.id, approval.id))),
      /approval_requests_decided_by_check/,
    );
    await expectRejects(
      withTenantContext(ctxA, (tx) => tx.update(approvalRequests).set({ status: "pending" }).where(eq(approvalRequests.id, approval.id))),
      /is not allowed/,
    );
    const decided = await withTenantContext(ctxA, (tx) =>
      tx
        .update(approvalRequests)
        .set({ status: "approved", decidedByUserId: DEV_USER_ETA, decidedAt: new Date() })
        .where(eq(approvalRequests.id, approval.id))
        .returning(),
    );
    expect(decided).toHaveLength(1);
    await expectRejects(
      withTenantContext(ctxA, (tx) => tx.update(approvalRequests).set({ status: "rejected" }).where(eq(approvalRequests.id, approval.id))),
      /decided request is immutable/,
    );
    await expectRejects(
      withTenantContext(ctxA, (tx) =>
        tx.insert(approvalRequests).values({
          copropertyId: DEV_COPROPERTY_A,
          aiRunId: run.id,
          toolCallId: randomUUID(),
          requestedByAgentId: randomUUID(),
          ownerUserId: DEV_USER_ALPHA,
          reasonCode: "Texto libre",
          dueAt: new Date(),
        }),
      ),
      /approval_requests_reason_code_check/,
    );
  });

  test("the global kill function (SECURITY INVOKER) kills nothing for a non-operator app session", async () => {
    // EXECUTE is granted to gestiaph_app, so a tenant session can call it; fail-closed comes from the converted
    // operator policies: without a platform_operator app.user_id (and with no tenant scope) it sees no runs.
    const { run } = await seedRun(ctxA);
    const rows = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${DEV_USER_ALPHA}, true)`);
      await tx.execute(sql`select set_config('app.coproperty_id', '00000000-0000-0000-0000-000000000000', true)`);
      return tx.execute(sql`select * from gaos_kill_active_runs_global()`);
    });
    expect(rows).toEqual([]);
    const after = await withTenantContext(ctxA, (tx) => tx.select({ status: aiRuns.status }).from(aiRuns).where(eq(aiRuns.id, run.id)));
    expect(after[0]?.status).toBe("queued");
  });

  test("only one active mandate per agent and coproperty; a suspended one may coexist", async () => {
    const agentId = randomUUID();
    await withTenantContext(ctxA, (tx) => tx.insert(agentMandates).values(newMandate(DEV_COPROPERTY_A, { agentId })));
    await expectRejects(
      withTenantContext(ctxA, (tx) => tx.insert(agentMandates).values(newMandate(DEV_COPROPERTY_A, { agentId }))),
      /agent_mandates_active_agent_unique/,
    );
    // The insert trigger admits only active mandates, so a suspended one is reached by the legal transition first.
    await withTenantContext(ctxA, (tx) =>
      tx.update(agentMandates).set({ status: "suspended" }).where(eq(agentMandates.agentId, agentId)),
    );
    const next = await withTenantContext(ctxA, (tx) =>
      tx.insert(agentMandates).values(newMandate(DEV_COPROPERTY_A, { agentId })).returning(),
    );
    expect(next).toHaveLength(1);
  });

  test("an unscoped app-role read sees no mandates, runs or tool calls", async () => {
    await seedRun(ctxA);
    for (const table of [agentMandates, aiRuns, toolCalls]) {
      const rows = await db.transaction(async (tx) => {
        await enterUserContext(tx, DEV_USER_ALPHA);
        return tx.select().from(table);
      });
      expect(rows).toEqual([]);
    }
  });

  test("a global kill switch is visible to every tenant (rolled back: no global row is left)", async () => {
    await rolledBack(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${OPERATOR_ID}, true)`);
      await tx.execute(sql`SET LOCAL ROLE gestiaph_app`);
      const [row] = await tx
        .insert(killSwitch)
        .values({ scope: "global", reasonCode: "incidente_prueba", activatedBy: DEV_USER_ALPHA })
        .returning();
      for (const ctx of [ctxA, ctxB]) {
        await tx.execute(sql`RESET ROLE`);
        await enterUserContext(tx, DEV_USER_ALPHA);
        await enterTenantContext(tx, { userId: DEV_USER_ALPHA, copropertyId: ctx.copropertyId, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID });
        const seen = await tx.select({ id: killSwitch.id }).from(killSwitch);
        expect(seen.map((r) => r.id)).toContain(row!.id);
      }
    });
  });

  test("the app role cannot insert a global kill switch, nor update one (rolled back)", async () => {
    await expectRejects(
      withTenantContext({ ...ctxA, userId: DEV_USER_ETA }, (tx) =>
        tx.insert(killSwitch).values({ scope: "global", reasonCode: "intento_app", activatedBy: DEV_USER_ETA }),
      ),
      /row-level security/,
    );
    await rolledBack(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${OPERATOR_ID}, true)`);
      await tx.execute(sql`SET LOCAL ROLE gestiaph_app`);
      const [row] = await tx
        .insert(killSwitch)
        .values({ scope: "global", reasonCode: "incidente_prueba", activatedBy: DEV_USER_ALPHA })
        .returning();
      await tx.execute(sql`RESET ROLE`);
      await enterUserContext(tx, DEV_USER_ETA);
      await enterTenantContext(tx, { userId: DEV_USER_ETA, copropertyId: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID });
      // The write policy hides the global row from a tenant: the UPDATE matches nothing and raises no error.
      const touched = await tx
        .update(killSwitch)
        .set({ state: "released", releasedAt: new Date(), releasedBy: DEV_USER_ALPHA })
        .where(eq(killSwitch.id, row!.id))
        .returning({ id: killSwitch.id });
      expect(touched).toEqual([]);
    });
  });

  test("the owner connection without SET ROLE cannot write a global kill switch", async () => {
    await expectRejects(
      db.transaction((tx) =>
        tx.insert(killSwitch).values({ scope: "global", reasonCode: "owner_sin_rol", activatedBy: DEV_USER_ALPHA }),
      ),
      /row-level security/,
    );
  });

  test("a tenant-scoped kill switch row is invisible to the other tenant", async () => {
    const [row] = await withTenantContext(ctxA, (tx) =>
      tx
        .insert(killSwitch)
        .values({
          scope: "agent",
          copropertyId: DEV_COPROPERTY_A,
          agentId: randomUUID(),
          reasonCode: "agente_pausado",
          activatedBy: DEV_USER_ALPHA,
        })
        .returning(),
    );
    const forB = await withTenantContext(ctxB, (tx) => tx.select({ id: killSwitch.id }).from(killSwitch));
    expect(forB.map((r) => r.id)).not.toContain(row!.id);
  });

  test("a kill switch starts active; it is released only by an approved ApprovalRequest, and a release is final", async () => {
    const { run } = await seedRun(ctxA);
    const call = await seedToolCall(ctxA, run.id);
    const approval = await seedPendingApproval(ctxA, run.id, call.id);
    const [ks] = await withTenantContext(ctxA, (tx) =>
      tx
        .insert(killSwitch)
        .values({ scope: "agent", copropertyId: DEV_COPROPERTY_A, agentId: randomUUID(), reasonCode: "agente_pausado", activatedBy: DEV_USER_ALPHA })
        .returning(),
    );
    await expectRejects(
      withTenantContext(ctxA, (tx) => tx.insert(killSwitch).values({ scope: "tenant", copropertyId: DEV_COPROPERTY_A, reasonCode: "nace_liberado", activatedBy: DEV_USER_ALPHA, state: "released" })),
      /starts active/,
    );
    const release = (approvalId: string | null) =>
      withTenantContext(ctxA, (tx) =>
        tx
          .update(killSwitch)
          .set({ state: "released", releasedBy: DEV_USER_ALPHA, releasedAt: new Date(), releaseApprovalRequestId: approvalId })
          .where(eq(killSwitch.id, ks!.id))
          .returning(),
      );
    await expectRejects(release(null), /approved kill_switch_release ApprovalRequest/);
    await expectRejects(release(approval.id), /approved kill_switch_release ApprovalRequest/); // tool_call purpose, still pending
    const [releaseApproval] = await withTenantContext(ctxA, (tx) =>
      tx
        .insert(approvalRequests)
        .values({
          copropertyId: DEV_COPROPERTY_A,
          purpose: "kill_switch_release",
          killSwitchId: ks!.id,
          ownerUserId: DEV_USER_ALPHA,
          reasonCode: "agente_pausado",
          dueAt: new Date(Date.now() + 86_400_000),
        })
        .returning(),
    );
    await expectRejects(release(releaseApproval!.id), /approved kill_switch_release ApprovalRequest/); // still pending
    await withTenantContext(ctxA, (tx) =>
      tx.update(approvalRequests).set({ status: "approved", decidedByUserId: DEV_USER_ETA, decidedAt: new Date() }).where(eq(approvalRequests.id, releaseApproval!.id)),
    );
    const [released] = await release(releaseApproval!.id);
    expect(released?.state).toBe("released");
    await expectRejects(
      withTenantContext(ctxA, (tx) => tx.update(killSwitch).set({ state: "active", releasedAt: null, releasedBy: null, releaseApprovalRequestId: null }).where(eq(killSwitch.id, ks!.id))),
      /released switch is final/,
    );
  });

  test("gestiaph_platform reads no run rows, but the usage aggregate counts terminal runs", async () =>
 {
    const { run } = await seedRun(ctxA);
    await withTenantContext(ctxA, (tx) => tx.update(aiRuns).set({ status: "running" }).where(eq(aiRuns.id, run.id)));

    await withTenantContext(ctxA, (tx) =>
      tx.update(aiRuns).set({ status: "completed", endedAt: new Date(), costMicroUsd: 777 }).where(eq(aiRuns.id, run.id)),
    );
    const operatorId = randomUUID();
    const now = new Date();
    await db.insert(user).values({ id: operatorId, name: "M42 Operator", email: `${operatorId}@test.local`, createdAt: now, updatedAt: now });
    await db.insert(platformRoleGrants).values({ userId: operatorId, role: Role.PLATFORM_OPERATOR });
    await db.transaction(async (tx) =>
 {
      await tx.execute(sql`select set_config('app.user_id', ${operatorId}, true)`);
      await tx.execute(sql`SET LOCAL ROLE gestiaph_app`);
      const rows = await tx.select({ id: aiRuns.id }).from(aiRuns).where(eq(aiRuns.id, run.id));
      expect(rows).toHaveLength(0);
      await tx.execute(sql`SET LOCAL ROLE gestiaph_platform`);
      const agg = await tx.execute(
        sql`select total_runs, total_cost_micro_usd, runs_by_status from gaos_platform_usage(now() - interval '1 day', now() + interval '1 day')`,
      );
      expect(Number(agg[0]?.total_runs ?? 0)).toBeGreaterThanOrEqual(1);
      expect(Number(agg[0]?.total_cost_micro_usd ?? 0)).toBeGreaterThanOrEqual(777);
      const byStatus = agg[0]?.runs_by_status as { status: string; runs: number; cost_micro_usd: number }[] | undefined;
      expect(byStatus?.find((r) =>
 r.status === "completed")).toBeTruthy();
    });
  });
});
