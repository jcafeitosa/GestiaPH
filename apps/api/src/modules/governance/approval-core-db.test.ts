// M36 core over HTTP and Postgres: generated ids (F-01), persisted mode/order (F-03), persisted vote and the
// reject/abstain paths (F-04), approval_request persistence (F-11), audit + valid event types (F-13),
// and the approval_record/vote columns (F-14). Needs TEST_DATABASE_URL (migrations applied).
import { beforeEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { auditLog, approval, approvalRecord, approvalRequest, approvalVote, eventStore } from "../../db/schema.ts";
import { EVENT_TYPE_PATTERN } from "../../events/event-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_GAMMA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { castApprovalVote } from "./store.ts";
import { resetApprovalFixtures } from "./fixture-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

const app = createApp();

const ctx = (userId: string, copropertyId = DEV_COPROPERTY_A): TenantContext => ({
  userId,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: ["presidente_consejo", "consejero"],
});

function req(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Request {
  const all: Record<string, string> = {
    "x-coproperty-id": DEV_COPROPERTY_A,
    "x-dev-user-id": DEV_USER_GAMMA,
    ...headers,
  };
  if (body !== undefined) all["content-type"] = "application/json";
  return new Request(`http://localhost${path}`, {
    method,
    headers: all,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function create(over: Record<string, unknown> = {}) {
  const res = await app.handle(
    req("POST", "/v1/governance/approvals", {
      title: "Acta de prueba",
      mode: "DUAL",
      order: "sequential",
      ...over,
    }),
  );
  return { res, body: (await res.json()) as { approval?: { id: string; mode: string; order: string } ; error?: string } };
}

describe.skipIf(!DB_TESTS)("M36 core (HTTP + Postgres)", () => {
  beforeEach(async () => {
    resetDevTenantStore();
    await resetApprovalFixtures();
  });

  test("F-01: a create without id gets an appr- id and is persisted", async () => {
    const { res, body } = await create();
    expect(res.status).toBe(201);
    const id = body.approval?.id ?? "";
    expect(id).toMatch(/^appr-/);
    const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(approval).where(and(eq(approval.copropertyId, DEV_COPROPERTY_A), eq(approval.id, id))),
    );
    expect(row?.title).toBe("Acta de prueba");
    expect(row?.status).toBe("pending");
    const [record] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(approvalRecord).where(eq(approvalRecord.approvalId, id)),
    );
    expect(record?.status).toBe("pending");
  });

  test("F-01: an explicit id already used in the coproperty is 409 duplicate_record", async () => {
    const first = await create({ id: "appr-dup-1" });
    expect(first.res.status).toBe(201);
    const second = await create({ id: "appr-dup-1" });
    expect(second.res.status).toBe(409);
    expect(second.body.error).toBe("duplicate_record");
  });

  test("F-03: mode, order and subject are persisted and returned (not only validated)", async () => {
    const { res, body } = await create({
      mode: "BOARD_MAJORITY",
      order: "parallel",
      subject_type: "document_asset",
      subject_id: "doc-42",
    });
    expect(res.status).toBe(201);
    const id = body.approval?.id ?? "";
    expect(body.approval).toMatchObject({ mode: "BOARD_MAJORITY", order: "parallel" });
    const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) => tx.select().from(approval).where(eq(approval.id, id)));
    expect(row).toMatchObject({
      mode: "BOARD_MAJORITY",
      signatureOrder: "parallel",
      subjectType: "document_asset",
      subjectId: "doc-42",
      currencyCode: "COP",
    });
  });

  test("F-03: an invalid order is 422 invalid_order and writes nothing", async () => {
    const before = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select({ id: approval.id }).from(approval).where(eq(approval.copropertyId, DEV_COPROPERTY_A)),
    );
    const { res, body } = await create({ order: "diagonal" });
    expect(res.status).toBe(422);
    expect(body.error).toBe("invalid_order");
    const after = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select({ id: approval.id }).from(approval).where(eq(approval.copropertyId, DEV_COPROPERTY_A)),
    );
    expect(after.length).toBe(before.length);
  });

  test("F-04: reject and abstain are persisted per voter and only BOARD_ALL closes on a rejection", async () => {
    const boardAll = await create({ mode: "BOARD_ALL", votes_required: 2 });
    const id = boardAll.body.approval?.id ?? "";

    const abstained = await castApprovalVote(ctx("voter-abstain"), id, "abstain");
    expect(abstained?.status).toBe("pending");
    const voted = await castApprovalVote(ctx("voter-reject"), id, "reject");
    expect(voted?.status).toBe("rejected");

    const rows = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select({ vote: approvalVote.vote, personId: approvalVote.personId }).from(approvalVote).where(eq(approvalVote.approvalId, id)),
    );
    expect(rows.map((r) => r.vote).sort()).toEqual(["abstain", "reject"]);
    const [record] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(approvalRecord).where(eq(approvalRecord.approvalId, id)),
    );
    expect(record?.status).toBe("rejected");
    expect(record?.decidedAt).toBeInstanceOf(Date);
  });

  test("F-04: a rejection does not close BOARD_MAJORITY (RN-4)", async () => {
    const { body } = await create({ mode: "BOARD_MAJORITY", votes_required: 2 });
    const id = body.approval?.id ?? "";
    const vote = await castApprovalVote(ctx("voter-reject-bm"), id, "reject");
    expect(vote?.status).toBe("pending");
  });

  test("F-04: abstain never counts as approval", async () => {
    const { body } = await create({ votes_required: 1 });
    const id = body.approval?.id ?? "";
    const vote = await castApprovalVote(ctx("voter-abstain-2"), id, "abstain");
    expect(vote).toMatchObject({ status: "pending", votes_cast: 1 });
  });

  test("F-14: ip_hash is the SHA-256 hex of the client IP, never the address", async () => {
    const { body } = await create();
    const id = body.approval?.id ?? "";
    const res = await app.handle(
      req(
        "POST",
        `/v1/governance/approvals/${id}/vote`,
        { vote: "approve" },
        // X-Forwarded-For is appended to by the proxy, so its first entry is client-controlled: only X-Real-IP is evidence.
        { "x-forwarded-for": "203.0.113.7, 10.0.0.1", "x-real-ip": "198.51.100.9" },
      ),
    );
    expect(res.status).toBe(200);
    const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select({ ipHash: approvalVote.ipHash, vote: approvalVote.vote }).from(approvalVote).where(eq(approvalVote.approvalId, id)),
    );
    expect(row?.vote).toBe("approve");
    expect(row?.ipHash).toBe(createHash("sha256").update("198.51.100.9").digest("hex"));
    expect(row?.ipHash).not.toBe(createHash("sha256").update("203.0.113.7").digest("hex"));
    expect(row?.ipHash).not.toContain("198.51.100.9");
  });

  test("F-14: person_id is persisted when the session id is a uuid", async () => {
    const { body } = await create();
    const id = body.approval?.id ?? "";
    const person = "8f14e45f-ceea-467f-a0b7-0e6e2f7a2f3d";
    await castApprovalVote(ctx(person), id, "approve");
    const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select({ personId: approvalVote.personId }).from(approvalVote).where(eq(approvalVote.approvalId, id)),
    );
    expect(row?.personId).toBe(person);
  });

  test("F-13: events follow the event-store pattern and the vote no longer 500s", async () => {
    const { body } = await create();
    const id = body.approval?.id ?? "";
    const vote = await app.handle(req("POST", `/v1/governance/approvals/${id}/vote`, { vote: "approve" }));
    expect(vote.status).toBe(200);

    const rows = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx
        .select({ type: eventStore.type })
        .from(eventStore)
        .where(eq(eventStore.streamId, `governance:${DEV_COPROPERTY_A}`)),
    );
    const types = rows.map((r) => r.type);
    expect(types).toContain("governance.approval.voted.v1");
    for (const type of types) expect(type).toMatch(EVENT_TYPE_PATTERN);
    expect(types).not.toContain("approval.voted");
  });

  test("F-13: creation, vote and conclusion write audit_log entries", async () => {
    const { body } = await create({ votes_required: 1 });
    const id = body.approval?.id ?? "";
    const vote = await app.handle(req("POST", `/v1/governance/approvals/${id}/vote`, { vote: "approve" }));
    expect(vote.status).toBe(200);

    const rows = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx
        .select({ action: auditLog.action })
        .from(auditLog)
        .where(and(eq(auditLog.copropertyId, DEV_COPROPERTY_A), eq(auditLog.entityRef, `approval:${id}`))),
    );
    expect(rows.map((r) => r.action).sort()).toEqual(["approval.completed", "approval.created", "approval.voted"]);
  });

  test("F-11: approval-requests are persisted with owner, subject, mode and due date", async () => {
    const res = await app.handle(
      req("POST", "/v1/governance/approval-requests", {
        id: "ar-core-1",
        owner_person_id: "person-1",
        subject_type: "payment_intent",
        subject_id: "pay-1",
        mode: "TRIPLE",
        order: "hybrid",
        reason: "Pago recurrente",
        due_at: "2026-12-31T23:59:59.000Z",
      }),
    );
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ approval_request_id: "ar-core-1" });
    const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(approvalRequest).where(eq(approvalRequest.id, "ar-core-1")),
    );
    expect(row).toMatchObject({
      copropertyId: DEV_COPROPERTY_A,
      ownerPersonId: "person-1",
      subjectType: "payment_intent",
      subjectId: "pay-1",
      mode: "TRIPLE",
      signatureOrder: "hybrid",
      status: "pending",
    });
    expect(row?.dueAt).toBeInstanceOf(Date);
  });

  test("F-11/F-14: approval_request and approval_record are tenant isolated (RLS, rule C)", async () => {
    await app.handle(
      req("POST", "/v1/governance/approval-requests", {
        id: "ar-rls-1",
        owner_person_id: "person-1",
        subject_type: "payment_intent",
        subject_id: "pay-1",
      }),
    );
    const created = await create();
    const approvalId = created.body.approval?.id ?? "";

    const inA = await withTenantContext(ctx(DEV_USER_GAMMA, DEV_COPROPERTY_A), async (tx) => ({
      requests: await tx.select({ id: approvalRequest.id }).from(approvalRequest).where(eq(approvalRequest.id, "ar-rls-1")),
      records: await tx.select({ id: approvalRecord.id }).from(approvalRecord).where(eq(approvalRecord.approvalId, approvalId)),
    }));
    expect(inA.requests).toHaveLength(1);
    expect(inA.records).toHaveLength(1);

    const inB = await withTenantContext(ctx(DEV_USER_GAMMA, DEV_COPROPERTY_B), async (tx) => ({
      requests: await tx.select({ id: approvalRequest.id }).from(approvalRequest),
      records: await tx.select({ id: approvalRecord.id }).from(approvalRecord),
      // A write from B matches nothing: the policy filters A's rows out before the UPDATE can touch them.
      updatedRequests: await tx
        .update(approvalRequest)
        .set({ reason: "written from B" })
        .where(eq(approvalRequest.id, "ar-rls-1"))
        .returning({ id: approvalRequest.id }),
      updatedRecords: await tx
        .update(approvalRecord)
        .set({ status: "approved", decidedAt: new Date() })
        .where(eq(approvalRecord.approvalId, approvalId))
        .returning({ id: approvalRecord.id }),
    }));
    expect(inB).toEqual({ requests: [], records: [], updatedRequests: [], updatedRecords: [] });
    // An INSERT that claims A's coproperty_id is refused by the WITH CHECK of the policy.
    const rejected = await withTenantContext(ctx(DEV_USER_GAMMA, DEV_COPROPERTY_B), (tx) =>
      tx.insert(approvalRequest).values({
        id: "ar-rls-from-b",
        copropertyId: DEV_COPROPERTY_A,
        ownerPersonId: "person-b",
        subjectType: "payment_intent",
        subjectId: "pay-b",
      }),
    ).then(
      () => null,
      (err: unknown) => err as { message?: string; cause?: { message?: string } },
    );
    expect(rejected).not.toBeNull();
    // Drizzle wraps the driver error: the policy message lives on the cause.
    expect(`${rejected?.message ?? ""} ${rejected?.cause?.message ?? ""}`).toMatch(/row-level security/);
  });
});
