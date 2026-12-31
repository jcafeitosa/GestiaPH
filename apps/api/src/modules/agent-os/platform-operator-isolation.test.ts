// M42-01: a person who holds platform_operator and is also admin_ph of coproperty A must not read or change anything of
// coproperty B on the tenant routes. The platform policies of migration 0117 (kill switch, expiry) have no tenant
// predicate and combine with the tenant policies by OR, so only the explicit coproperty filter of service.ts refuses B.
// HTTP on real Postgres. Gated on TEST_DATABASE_URL.
import { afterAll, afterEach, beforeAll, describe, expect, spyOn, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import { aiRuns, approvalRequests, eventStore, killSwitch, platformRoleGrants, user } from "../../db/schema.ts";
import * as devStore from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { setTenantScope, withTenantContext } from "../../tenant/rls.ts";
import {
  AI_MAX_PARALLEL_RUNS,
  engageGlobalKillSwitch,
  engageKillSwitch,
  openAiRun,
  recordToolCall,
  requestApproval,
  requestKillSwitchRelease,
  type AgentActor,
} from "./service.ts";
import {
  cancelLeftoverActiveRuns,
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_USER_BETA,
  DRAFT_TOOL,
  ensureTenantRows,
  hashA,
  hashB,
  humanHeaders,
  MODULE,
  newIdempotencyKey,
  scopeFor,
  seedMandate,
  tenantCtx,
  uniqueModule,
} from "./test-fixtures.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const app = createApp();

/** Platform operator (grant row) that is also admin_ph of A. A dedicated user: the owner role cannot delete a grant (0144),
 *  so granting a shared dev user would make it an operator in every later suite. */
const OPERATOR_ID = randomUUID();
const operatorInA = humanHeaders(OPERATOR_ID, DEV_COPROPERTY_A);
const FUTURE = () => new Date(Date.now() + 86_400_000).toISOString();
const PAST = () => new Date(Date.now() - 60_000).toISOString();

type Row = { id: string; coproperty_id: string };
type Body = { error?: string; approval_requests: Row[]; runs: Row[]; kill_switches: Row[] };

async function call(method: string, path: string, body?: unknown, extra: Record<string, string> = {}) {
  const res = await app.handle(
    new Request(`http://localhost${path}`, {
      method,
      headers: { ...operatorInA, ...extra },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
  const json = (await res.json().catch(() => ({}))) as Body;
  return { status: res.status, body: json };
}

function actorOf(mandate: Awaited<ReturnType<typeof seedMandate>>): AgentActor {
  return {
    agent_id: mandate.agentId,
    mandate_id: mandate.id,
    coproperty_id: mandate.copropertyId,
    managementCompanyId: scopeFor(mandate.copropertyId).managementCompanyId,
  };
}

async function openRun(actor: AgentActor): Promise<string> {
  const { run } = await openAiRun(actor, {
    mandate_id: actor.mandate_id,
    purpose_code: "pqrs_reply",
    module_code: MODULE,
    idempotency_key: newIdempotencyKey(),
  });
  return run.id;
}

/** A run awaiting the decision of a pending approval. The owner is never the operator, so segregation does not refuse. */
async function seedPendingApproval(copropertyId: string, dueAt = FUTURE()) {
  const actor = actorOf(await seedMandate(copropertyId));
  const runId = await openRun(actor);
  const { toolCall } = await recordToolCall(actor, runId, {
    tool_id: DRAFT_TOOL,
    risk_class: "draft",
    input_hash: hashA,
    output_hash: hashB,
    idempotency_key: newIdempotencyKey(),
  });
  const { approval } = await requestApproval(actor, runId, {
    tool_call_id: toolCall.id,
    reason_code: "value_over_limit",
    owner_user_id: DEV_USER_BETA,
    due_at: dueAt,
  });
  return { actor, runId, toolCallId: toolCall.id, approvalId: approval.id };
}

async function runStatus(copropertyId: string, runId: string) {
  const [row] = await ownerTx(copropertyId, (tx) => tx.select().from(aiRuns).where(eq(aiRuns.id, runId)));
  return row?.status;
}

async function approvalStatus(copropertyId: string, approvalId: string) {
  const [row] = await ownerTx(copropertyId, (tx) =>
    tx.select().from(approvalRequests).where(eq(approvalRequests.id, approvalId)),
  );
  return row?.status;
}

const idsOf = (rows: { id: string }[]) => rows.map((r) => r.id);

describe.skipIf(!DB_TESTS)("M42-01: platform operator with a membership in A, data in B (HTTP, Postgres)", () => {
  const findMembership = devStore.findMembership;
  let membershipSpy: ReturnType<typeof spyOn<typeof devStore, "findMembership">> | undefined;

  beforeAll(async () => {
    await ensureTenantRows();
    await cancelLeftoverActiveRuns();
    const now = new Date();
    await db
      .insert(user)
      .values({ id: OPERATOR_ID, name: "M42 Operator", email: `${OPERATOR_ID}@test.local`, createdAt: now, updatedAt: now });
    await db.insert(platformRoleGrants).values({ userId: OPERATOR_ID, role: Role.PLATFORM_OPERATOR });
    // The membership of the operator: admin_ph of A only. Every other lookup goes to the real store.
    membershipSpy = spyOn(devStore, "findMembership").mockImplementation((userId, copropertyId) =>
      userId === OPERATOR_ID && copropertyId === DEV_COPROPERTY_A
        ? { ...scopeFor(DEV_COPROPERTY_A, OPERATOR_ID), roles: [Role.ADMIN_PH] }
        : findMembership(userId, copropertyId),
    );
  });

  afterEach(cancelLeftoverActiveRuns);
  afterAll(() => membershipSpy?.mockRestore());

  test("precondition: the platform policies do show B's rows to this user under RLS alone", async () => {
    const b = await seedPendingApproval(DEV_COPROPERTY_B);
    const seen = await withTenantContext(scopeFor(DEV_COPROPERTY_A, OPERATOR_ID), (tx) =>
      tx.select({ id: approvalRequests.id }).from(approvalRequests).where(eq(approvalRequests.id, b.approvalId)),
    );
    expect(seen).toHaveLength(1);
  });

  test("the approvals list returns A and nothing of B", async () => {
    const a = await seedPendingApproval(DEV_COPROPERTY_A);
    const b = await seedPendingApproval(DEV_COPROPERTY_B);
    const res = await call("GET", "/v1/gaos/approvals?status=pending");
    expect(res.status).toBe(200);
    expect(idsOf(res.body.approval_requests)).toContain(a.approvalId);
    expect(idsOf(res.body.approval_requests)).not.toContain(b.approvalId);
    expect(new Set(res.body.approval_requests.map((r) => r.coproperty_id))).toEqual(new Set([DEV_COPROPERTY_A]));
  });

  test("the tasks list returns A and nothing of B, with and without a status filter", async () => {
    const a = await seedPendingApproval(DEV_COPROPERTY_A);
    const b = await seedPendingApproval(DEV_COPROPERTY_B);
    for (const query of ["", "?status=awaiting_approval"]) {
      const res = await call("GET", `/v1/gaos/tasks${query}`);
      expect(res.status).toBe(200);
      expect(idsOf(res.body.runs)).toContain(a.runId);
      expect(idsOf(res.body.runs)).not.toContain(b.runId);
      expect(new Set(res.body.runs.map((r) => r.coproperty_id))).toEqual(new Set([DEV_COPROPERTY_A]));
    }
  });

  test("a run of B opens as 404; a run of A opens", async () => {
    const a = await seedPendingApproval(DEV_COPROPERTY_A);
    const b = await seedPendingApproval(DEV_COPROPERTY_B);
    expect((await call("GET", `/v1/gaos/runs/${a.runId}`)).status).toBe(200);
    const res = await call("GET", `/v1/gaos/runs/${b.runId}`);
    expect(res.status).toBe(404);
    expect(res.body.error).toBe("ai_run_not_found");
  });

  test("an approval of B cannot be decided: 404, and B is unchanged; the one of A can", async () => {
    const a = await seedPendingApproval(DEV_COPROPERTY_A);
    const b = await seedPendingApproval(DEV_COPROPERTY_B);
    for (const decision of ["approved", "rejected"]) {
      const res = await call("POST", `/v1/gaos/approval-requests/${b.approvalId}/decision`, { decision });
      expect(res.status).toBe(404);
      expect(res.body.error).toBe("approval_request_not_found");
    }
    expect(await approvalStatus(DEV_COPROPERTY_B, b.approvalId)).toBe("pending");
    expect(await runStatus(DEV_COPROPERTY_B, b.runId)).toBe("awaiting_approval");
    expect((await call("POST", `/v1/gaos/approval-requests/${a.approvalId}/decision`, { decision: "approved" })).status).toBe(200);
  });

  test("an overdue approval of B is not expired by a decision sent from A", async () => {
    const b = await seedPendingApproval(DEV_COPROPERTY_B, PAST());
    const res = await call("POST", `/v1/gaos/approval-requests/${b.approvalId}/decision`, { decision: "approved" });
    expect(res.status).toBe(404);
    expect(await approvalStatus(DEV_COPROPERTY_B, b.approvalId)).toBe("pending");
    expect(await runStatus(DEV_COPROPERTY_B, b.runId)).toBe("awaiting_approval");
  });

  test("an overdue kill-switch release request of B is not expired from A, and A's stream gets no event of it", async () => {
    const ctxB = tenantCtx(DEV_COPROPERTY_B, DEV_USER_BETA);
    // A module no other test uses: the switch stays active and stops no other run.
    const ks = await engageKillSwitch(ctxB, { scope: "module", target_id: uniqueModule(), reason_code: "suspicious_activity" });
    const req = await requestKillSwitchRelease(ctxB, ks.id, { reason_code: "suspicious_activity", due_at: PAST() });
    const res = await call("POST", `/v1/gaos/approval-requests/${req.id}/decision`, { decision: "approved" });
    expect(await approvalStatus(DEV_COPROPERTY_B, req.id)).toBe("pending");
    expect(res.status).toBe(404);
    const events = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(eventStore).where(eq(eventStore.streamId, `ai_kill_switch:${DEV_COPROPERTY_A}`)),
    );
    expect(events.filter((e) => JSON.stringify(e.payload).includes(req.id))).toEqual([]);

    const listed = await call("GET", "/v1/gaos/kill-switch");
    expect(listed.status).toBe(200);
    expect(idsOf(listed.body.kill_switches)).not.toContain(ks.id);
  });

  test("a run of B cannot be cancelled, paused or resumed: 404, and it stays as it was", async () => {
    const b = await seedPendingApproval(DEV_COPROPERTY_B);
    for (const action of ["cancel", "pause", "resume"]) {
      const res = await call("POST", `/v1/gaos/runs/${b.runId}/${action}`);
      expect({ action, status: res.status, error: res.body.error }).toEqual({ action, status: 404, error: "ai_run_not_found" });
    }
    expect(await runStatus(DEV_COPROPERTY_B, b.runId)).toBe("awaiting_approval");
    expect(await approvalStatus(DEV_COPROPERTY_B, b.approvalId)).toBe("pending");
  });

  test("drafts, agents and mandates of B read as absent", async () => {
    const b = await seedPendingApproval(DEV_COPROPERTY_B);
    const draft = await call("POST", `/v1/gaos/drafts/${b.toolCallId}/confirm`, undefined, { "idempotency-key": newIdempotencyKey() });
    expect(draft.status).toBe(404);
    expect((await call("GET", `/v1/gaos/agents/${b.actor.agent_id}`)).status).toBe(404);
    for (const action of ["suspend", "revoke", "token"]) {
      expect((await call("POST", `/v1/gaos/mandates/${b.actor.mandate_id}/${action}`)).status).toBe(404);
    }
    expect(await approvalStatus(DEV_COPROPERTY_B, b.approvalId)).toBe("pending");
  });

  // The agent context sets app.user_id to the agent id, and a mandate accepts any uuid as agent id, an operator's included.
  test("runs of B do not count in the quota of A for an agent whose id holds the operator grant", async () => {
    const actorB = actorOf(await seedMandate(DEV_COPROPERTY_B));
    for (let i = 0; i < AI_MAX_PARALLEL_RUNS; i += 1) await openRun(actorB);
    const mandateA = await seedMandate(DEV_COPROPERTY_A, OPERATOR_ID);
    try {
      expect(await openRun(actorOf(mandateA))).toBeString();
    } finally {
      expect((await call("POST", `/v1/gaos/mandates/${mandateA.id}/revoke`)).status).toBe(200);
    }
  });

  test("the global kill switch still kills B's runs and expires its approvals (rolled back)", async () => {
    const b = await seedPendingApproval(DEV_COPROPERTY_B);
    const marker = new Error(`rollback ${randomUUID()}`);
    let after: { run?: string; approval?: string; scope?: string } = {};
    await db
      .transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.user_id', ${OPERATOR_ID}, true)`);
        const ks = await engageGlobalKillSwitch(tx, OPERATOR_ID, { scope: "global", target_id: null, reason_code: "suspicious_activity" });
        await setTenantScope(tx, scopeFor(DEV_COPROPERTY_B));
        const [run] = await tx.select().from(aiRuns).where(eq(aiRuns.id, b.runId));
        const [approval] = await tx.select().from(approvalRequests).where(eq(approvalRequests.id, b.approvalId));
        const [row] = await tx.select().from(killSwitch).where(eq(killSwitch.id, ks.id));
        after = { run: run?.status, approval: approval?.status, scope: row?.scope };
        throw marker;
      })
      .catch((err: unknown) => {
        if (err !== marker) throw err;
      });
    expect(after).toEqual({ run: "killed", approval: "expired", scope: "global" });
  });
});
