// M42 service functions on real Postgres (no HTTP). Gated on TEST_DATABASE_URL. Covers what the routes cannot show
// directly: two tool calls racing on one run keep a single hash chain (the run row lock), an approval that passes its

// due date expires and cancels the run, a tenant switch of A does not stop an agent of B (C-4, RN-10), and the global
// switch is writable only by a platform operator (migration 0117). Writes that must not persist run in a transaction
// that is rolled back.
import { beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { killSwitch, eventStore, platformRoleGrants, user } from "../../db/schema.ts";
import { AI_EVENT_TYPES, aiApprovalDecidedPayloadSchema, aiKillSwitchChangedPayloadSchema, aiRunStateChangedPayloadSchema } from "@gestiaph/contracts/agent-os";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_USER_ALPHA, DEV_USER_ETA } from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import { verifyToolCallChain } from "./state-machine.ts";
import {
  cancelLeftoverActiveRuns,
  DRAFT_TOOL,
  ensureTenantRows,
  hashA,
  hashB,
  READ_TOOL,
  scopeFor,
  seedMandate,
  tenantCtx,
  MODULE,
  uniqueModule,
} from "./test-fixtures.ts";
import {
  cancelRun,
  decideApproval,
  engageGlobalKillSwitch,
  engageKillSwitch,
  getAiRunDetail,
  listKillSwitches,
  openAiRun,
  recordToolCall,
  releaseKillSwitch,
  requestApproval,
  requestKillSwitchRelease,
  type AgentActor,
} from "./service.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
/** Dedicated platform operator for the global-switch test. Never DEV_USER_ALPHA: granting a dev tenant user the
 *  operator predicate would make cross-tenant operator policies visible inside ordinary tenant contexts. */
const OPERATOR_ID = randomUUID();

function actorOf(mandate: Awaited<ReturnType<typeof seedMandate>>): AgentActor {
  return {
    agent_id: mandate.agentId,
    mandate_id: mandate.id,
    coproperty_id: mandate.copropertyId,
    managementCompanyId: scopeFor(mandate.copropertyId).managementCompanyId,
  };
}

const callBody = (toolId: string, riskClass: "read" | "draft" | "write" | "escalate") => ({
  tool_id: toolId,
  risk_class: riskClass,
  input_hash: hashA,
  output_hash: hashB,
  idempotency_key: `call-${randomUUID()}`,
});

const FUTURE = () => new Date(Date.now() + 86_400_000).toISOString();

async function openRunFor(mandate: Awaited<ReturnType<typeof seedMandate>>, moduleCode = MODULE) {
  const { run } = await openAiRun(actorOf(mandate), {
    mandate_id: mandate.id,
    purpose_code: "pqrs_reply",
    module_code: moduleCode,
    idempotency_key: `run-${randomUUID()}`,
  });
  return run;
}

class Rollback extends Error {}

/** Runs fn in a transaction that always rolls back (the global switch must not stay active for other suites). */
async function rolledBack(fn: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<void>): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      await fn(tx);
      throw new Rollback("rollback");
    });
  } catch (err) {
    if (!(err instanceof Rollback)) throw err;
  }
}

describe.skipIf(!DB_TESTS)("M42 service on Postgres", () => {
  beforeAll(async () => {
    await ensureTenantRows();
    await cancelLeftoverActiveRuns();
    const now = new Date();
    await db
      .insert(user)
      .values({ id: OPERATOR_ID, name: "M42 Operator", email: `${OPERATOR_ID}@test.local`, createdAt: now, updatedAt: now })
      .onConflictDoNothing();
    await db.insert(platformRoleGrants).values({ userId: OPERATOR_ID, role: "platform_operator" }).onConflictDoNothing();
  });

  test("two tool calls racing on one run keep one hash chain: seq 1 and 2, no gap, no fork", async () => {
    const mandate = await seedMandate(DEV_COPROPERTY_A);
    const run = await openRunFor(mandate);
    const actor = actorOf(mandate);
    const [a, b] = await Promise.all([
      recordToolCall(actor, run.id, callBody(READ_TOOL, "read")),
      recordToolCall(actor, run.id, callBody(READ_TOOL, "read")),
    ]);
    expect([a.toolCall.seq, b.toolCall.seq].sort()).toEqual([1, 2]);
    const detail = await getAiRunDetail(tenantCtx(DEV_COPROPERTY_A), run.id);
    expect(detail.tool_calls.map((c) => c.seq)).toEqual([1, 2]);
    expect(detail.tool_calls[1]!.prev_hash).toBe(detail.tool_calls[0]!.hash);
    expect(detail.chain).toEqual({ ok: true });
    await cancelRun(tenantCtx(DEV_COPROPERTY_A), run.id);
  });

  test("the chain check finds a link edited in memory (the table itself refuses UPDATE, T-5)", async () => {
    const mandate = await seedMandate(DEV_COPROPERTY_A);
    const run = await openRunFor(mandate);
    await recordToolCall(actorOf(mandate), run.id, callBody(READ_TOOL, "read"));
    await recordToolCall(actorOf(mandate), run.id, callBody(READ_TOOL, "read"));
    const detail = await getAiRunDetail(tenantCtx(DEV_COPROPERTY_A), run.id);
    const rows = detail.tool_calls.map((c) => ({
      ai_run_id: c.ai_run_id,
      seq: c.seq,
      tool_id: c.tool_id,
      risk_class: c.risk_class,
      input_hash: c.input_hash,
      output_hash: c.output_hash,
      prev_hash: c.prev_hash,
      hash: c.hash,
    }));
    expect(verifyToolCallChain(rows)).toEqual({ ok: true });
    const tampered = rows.map((r, i) => (i === 0 ? { ...r, output_hash: "f".repeat(64) } : r));
    expect(verifyToolCallChain(tampered)).toEqual({ ok: false, index: 0, reason: "hash_mismatch" });
    await cancelRun(tenantCtx(DEV_COPROPERTY_A), run.id);
  });

  test("an approval past its due date expires on decision: the run is cancelled and the answer says expired", async () => {
    const mandate = await seedMandate(DEV_COPROPERTY_A);
    const run = await openRunFor(mandate);
    const draft = await recordToolCall(actorOf(mandate), run.id, callBody(DRAFT_TOOL, "draft"));
    const req = await requestApproval(actorOf(mandate), run.id, {
      tool_call_id: draft.toolCall.id,
      reason_code: "value_over_limit",
      owner_user_id: DEV_USER_ALPHA,
      due_at: new Date(Date.now() - 60_000).toISOString(),
    });
    expect(req.approval.status).toBe("pending");
    const out = await decideApproval(tenantCtx(DEV_COPROPERTY_A, DEV_USER_ETA), req.approval.id, "approved");
    expect(out.expired).toBe(true);
    expect(out.approval.status).toBe("expired");
    expect(out.run?.status).toBe("cancelled");
    const rows = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(eventStore).where(eq(eventStore.streamId, `ai_run:${run.id}`)),
    );
    const decided = rows.find((r) => r.type === AI_EVENT_TYPES.approvalDecided);
    expect(aiApprovalDecidedPayloadSchema.safeParse(decided!.payload).success).toBe(true);
    const changed = rows.filter((r) => r.type === AI_EVENT_TYPES.runStateChanged).pop();
    expect(aiRunStateChangedPayloadSchema.safeParse(changed!.payload).success).toBe(true);
  });

  test("cancelling a run expires its pending approvals and writes one decided event per approval", async () => {
    const mandate = await seedMandate(DEV_COPROPERTY_A);
    const run = await openRunFor(mandate);
    const draft = await recordToolCall(actorOf(mandate), run.id, callBody(DRAFT_TOOL, "draft"));
    const req = await requestApproval(actorOf(mandate), run.id, {
      tool_call_id: draft.toolCall.id,
      reason_code: "value_over_limit",
      owner_user_id: DEV_USER_ALPHA,
      due_at: FUTURE(),
    });
    await cancelRun(tenantCtx(DEV_COPROPERTY_A), run.id);
    const rows = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(eventStore).where(eq(eventStore.streamId, `ai_run:${run.id}`)),
    );
    const expired = rows.filter((r) => r.type === AI_EVENT_TYPES.approvalDecided);
    expect(expired).toHaveLength(1);
    expect(expired[0]!.payload).toMatchObject({ approval_request_id: req.approval.id, decision: "expired" });
  });

  test("a tenant switch of A does not stop an agent of B (C-4, RN-10); releasing it restores A", async () => {
    const mandateA = await seedMandate(DEV_COPROPERTY_A);
    const mandateB = await seedMandate(DEV_COPROPERTY_B);
    const ctxA = tenantCtx(DEV_COPROPERTY_A);
    const runA = await openRunFor(mandateA);
    const draft = await recordToolCall(actorOf(mandateA), runA.id, callBody(DRAFT_TOOL, "draft"));
    const req = await requestApproval(actorOf(mandateA), runA.id, {
      tool_call_id: draft.toolCall.id,
      reason_code: "value_over_limit",
      owner_user_id: DEV_USER_ALPHA,
      due_at: FUTURE(),
    });
    await decideApproval(tenantCtx(DEV_COPROPERTY_A, DEV_USER_ETA), req.approval.id, "approved");

    const ks = await engageKillSwitch(ctxA, { scope: "tenant", target_id: DEV_COPROPERTY_A, reason_code: "suspicious_activity" });
    const runB = await openRunFor(mandateB);
    expect(runB.status).toBe("running");
    await expect(recordToolCall(actorOf(mandateA), runA.id, callBody(READ_TOOL, "read"))).rejects.toMatchObject({ key: "killSwitchActive" });
    const bCall = await recordToolCall(actorOf(mandateB), runB.id, callBody(READ_TOOL, "read"));
    expect(bCall.toolCall.seq).toBe(1);

    const visibleToB = await listKillSwitches(tenantCtx(DEV_COPROPERTY_B, DEV_USER_ALPHA));
    expect(visibleToB.map((k) => k.id)).not.toContain(ks.id);

    const released = await releaseFromNewApproval(ks.id);
    expect(released.state).toBe("released");
    // runA was killed by the switch; only B's run is left to cancel.
    await cancelRun(tenantCtx(DEV_COPROPERTY_B), runB.id);
  });

  test("an active tenant switch refuses a new run of its agent: openAiRun throws killSwitchActive (RN-10)", async () => {
    const mandateA = await seedMandate(DEV_COPROPERTY_A);
    const ks = await engageKillSwitch(tenantCtx(DEV_COPROPERTY_A), { scope: "tenant", target_id: DEV_COPROPERTY_A, reason_code: "suspicious_activity" });
    try {
      await expect(openRunFor(mandateA)).rejects.toMatchObject({ key: "killSwitchActive" });
    } finally {
      // Release even on failure: an active tenant switch left behind here refuses every later suite's runs in A.
      await releaseFromNewApproval(ks.id);
    }
  });

  test("the kill switch event matches its contract and carries no free text", async () => {
    const ctxA = tenantCtx(DEV_COPROPERTY_A);
    const ks = await engageKillSwitch(ctxA, { scope: "module", target_id: uniqueModule(), reason_code: "suspicious_activity" });
    const rows = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(eventStore).where(eq(eventStore.streamId, `ai_kill_switch:${DEV_COPROPERTY_A}`)),
    );
    const mine = rows.find((r) => (r.payload as { kill_switch_id?: string }).kill_switch_id === ks.id);
    expect(aiKillSwitchChangedPayloadSchema.safeParse(mine!.payload).success).toBe(true);
    const row = await ownerTx(DEV_COPROPERTY_A, (tx) => tx.select().from(killSwitch).where(eq(killSwitch.id, ks.id)));
    expect(row[0]?.state).toBe("active");
    await releaseFromNewApproval(ks.id);
  });

  test("only the platform role writes a global switch: a tenant context cannot insert one", async () => {
    await expect(
      withTenantContext(scopeFor(DEV_COPROPERTY_A), (tx) =>
        tx.insert(killSwitch).values({ scope: "global", reasonCode: "suspicious_activity", activatedBy: DEV_USER_ALPHA }),
      ),
    ).rejects.toThrow();
  });

  test("the global switch is written by a platform operator (rolled back here, so no suite sees it)", async () => {
    await rolledBack(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${OPERATOR_ID}, true)`);
      const row = await engageGlobalKillSwitch(tx, OPERATOR_ID, {
        scope: "global",
        target_id: null,
        reason_code: "suspicious_activity",
      });
      expect(row).toMatchObject({ scope: "global", target_id: null, state: "active", released_at: null });
    });
  });
});

/** RN-10 release flow: admin asks, another human approves (segregation), admin releases. Leaves the tenant clean. */
async function releaseFromNewApproval(killSwitchId: string) {
  const ctxA = tenantCtx(DEV_COPROPERTY_A);
  const req = await requestKillSwitchRelease(ctxA, killSwitchId, {
    reason_code: "suspicious_activity",
    due_at: FUTURE(),
  });
  await decideApproval(tenantCtx(DEV_COPROPERTY_A, DEV_USER_ETA), req.id, "approved");
  return releaseKillSwitch(ctxA, killSwitchId, req.id);
}

