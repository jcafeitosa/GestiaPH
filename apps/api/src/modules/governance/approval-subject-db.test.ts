// RF-174 (#446): an M36 approval is anchored to the object it approves. The anchor is written on
// create, readable back through the subject filter (HTTP and store), and carried by the
// governance.approval.decided.v1 / completed.v1 events consumers (M35, M45, M51, M53) await.
// Needs TEST_DATABASE_URL (migrations applied) via scripts/test-db.sh.
import { beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { eventStore } from "../../db/schema.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_USER_DELTA,
  DEV_USER_EPSILON,
  DEV_USER_ETA,
  DEV_USER_GAMMA,
  DEV_USER_IOTA,
  DEV_USER_KAPPA,
  DEV_USER_THETA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { getVerifiedApprovalRecord, listApprovals } from "./store.ts";
import { resetApprovalFixtures } from "./fixture-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const app = createApp();

const ctx = (userId: string, copropertyId = DEV_COPROPERTY_A): TenantContext => ({
  userId,
  managementCompanyId: "11111111-1111-4111-8111-111111111111",
  copropertyId,
  roles: ["presidente_consejo", "consejero"],
});

type ApprovalBody = {
  approval?: {
    id: string;
    status: string;
    module_ref: string;
    subject_type: string | null;
    subject_id: string | null;
  };
  error?: string;
  items?: ApprovalBody["approval"][];
};

function req(method: string, path: string, body?: unknown): Request {
  const headers: Record<string, string> = {
    "x-coproperty-id": DEV_COPROPERTY_A,
    "x-dev-user-id": DEV_USER_GAMMA,
  };
  if (body !== undefined) headers["content-type"] = "application/json";
  return new Request(`http://localhost${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function createAnchored() {
  const res = await app.handle(
    req("POST", "/v1/governance/approvals", {
      title: "Pago proveedor anclado",
      votes_required: 1,
      module_ref: "M36",
      subject_type: "document_asset",
      subject_id: "doc-anchored-1",
    }),
  );
  const body = (await res.json()) as ApprovalBody;
  return { res, body };
}

describe.skipIf(!DB_TESTS)("RF-174 (#446): approval anchored to its subject object (HTTP + Postgres)", () => {
  beforeEach(async () => {
    resetDevTenantStore();
    await resetApprovalFixtures();
  });

  test("create persists the anchor and the list filter by subject returns exactly that approval", async () => {
    const { res, body } = await createAnchored();
    expect(res.status).toBe(201);
    expect(body.approval).toMatchObject({
      module_ref: "M36",
      subject_type: "document_asset",
      subject_id: "doc-anchored-1",
      status: "pending",
    });
    const approvalId = body.approval?.id ?? "";

    const filtered = await app.handle(
      req("GET", "/v1/governance/approvals?subject_type=document_asset&subject_id=doc-anchored-1"),
    );
    expect(filtered.status).toBe(200);
    const filteredBody = (await filtered.json()) as ApprovalBody;
    expect(filteredBody.items?.map((i) => i?.id)).toEqual([approvalId]);

    const other = await app.handle(
      req("GET", "/v1/governance/approvals?subject_type=document_asset&subject_id=doc-other"),
    );
    expect(other.status).toBe(200);
    expect(((await other.json()) as ApprovalBody).items).toEqual([]);
  });

  test("a subject filter with only one half, or an invalid subject_type, is 422 invalid_subject", async () => {
    for (const path of [
      "/v1/governance/approvals?subject_type=document_asset",
      "/v1/governance/approvals?subject_id=doc-anchored-1",
      "/v1/governance/approvals?subject_type=DocumentAsset&subject_id=doc-anchored-1",
    ]) {
      const res = await app.handle(req("GET", path));
      expect(res.status).toBe(422);
      expect(((await res.json()) as ApprovalBody).error).toBe("invalid_subject");
    }
  });

  test("the store reads back the anchor (list filter, verified record) and never across tenants", async () => {
    const { body } = await createAnchored();
    const approvalId = body.approval?.id ?? "";

    const items = (await listApprovals(ctx(DEV_USER_GAMMA), {
      subjectType: "document_asset",
      subjectId: "doc-anchored-1",
    })).items;
    expect(items.map((i) => i.id)).toEqual([approvalId]);
    expect(items[0]).toMatchObject({ subject_type: "document_asset", subject_id: "doc-anchored-1" });

    expect(await getVerifiedApprovalRecord(ctx(DEV_USER_GAMMA), approvalId)).toMatchObject({
      id: approvalId,
      status: "pending",
      subjectType: "document_asset",
      subjectId: "doc-anchored-1",
      moduleRef: "M36",
    });

    expect(
      (await listApprovals(ctx(DEV_USER_GAMMA, DEV_COPROPERTY_B), {
        subjectType: "document_asset",
        subjectId: "doc-anchored-1",
      })).items,
    ).toEqual([]);
  });

  test("the deciding vote emits governance.approval.decided.v1 (and completed/voted) carrying the subject", async () => {
    const { body } = await createAnchored();
    const approvalId = body.approval?.id ?? "";

    const vote = await app.handle(
      req("POST", `/v1/governance/approvals/${approvalId}/vote`, { vote: "approve" }),
    );
    expect(vote.status).toBe(200);
    expect(((await vote.json()) as ApprovalBody).approval).toMatchObject({
      id: approvalId,
      status: "approved",
      subject_type: "document_asset",
      subject_id: "doc-anchored-1",
    });

    const events = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx
        .select({ type: eventStore.type, payload: eventStore.payload })
        .from(eventStore)
        .where(eq(eventStore.streamId, `governance:${DEV_COPROPERTY_A}`)),
    );
    const forApproval = (type: string) =>
      events.filter(
        (e) => e.type === type && (e.payload as { approval_id?: string }).approval_id === approvalId,
      );

    const decided = forApproval("governance.approval.decided.v1");
    expect(decided).toHaveLength(1);
    expect(decided[0]?.payload).toMatchObject({
      approval_id: approvalId,
      module_ref: "M36",
      decision: "approved",
      subject_type: "document_asset",
      subject_id: "doc-anchored-1",
    });

    const completed = forApproval("governance.approval.completed.v1");
    expect(completed).toHaveLength(1);
    expect(completed[0]?.payload).toMatchObject({
      approval_id: approvalId,
      subject_type: "document_asset",
      subject_id: "doc-anchored-1",
    });

    const voted = forApproval("governance.approval.voted.v1");
    expect(voted).toHaveLength(1);
    expect(voted[0]?.payload).toMatchObject({
      approval_id: approvalId,
      subject_type: "document_asset",
      subject_id: "doc-anchored-1",
    });

    // The anchored approval is still found by its object after the decision, now approved.
    const filtered = await app.handle(
      req("GET", "/v1/governance/approvals?subject_type=document_asset&subject_id=doc-anchored-1"),
    );
    const filteredBody = (await filtered.json()) as ApprovalBody;
    expect(filteredBody.items).toEqual([
      expect.objectContaining({ id: approvalId, status: "approved" }),
    ]);

    // Decided exactly once: a later vote on the closed flow answers 404 (never a second decision).
    const lateVote = await app.handle(
      req("POST", `/v1/governance/approvals/${approvalId}/vote`, { vote: "approve" }),
    );
    expect(lateVote.status).toBe(404);
    const afterLate = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx
        .select({ type: eventStore.type, payload: eventStore.payload })
        .from(eventStore)
        .where(eq(eventStore.streamId, `governance:${DEV_COPROPERTY_A}`)),
    );
    expect(
      afterLate.filter(
        (e) =>
          e.type === "governance.approval.decided.v1" &&
          (e.payload as { approval_id?: string }).approval_id === approvalId,
      ),
    ).toHaveLength(1);
  });

  test("an unanchored approval stays out of every subject filter", async () => {
    await createAnchored();
    const items = (await listApprovals(ctx(DEV_USER_GAMMA), {
      subjectType: "document_asset",
      subjectId: "doc-anchored-1",
    })).items;
    expect(items.map((i) => i.id)).not.toContain("appr-001");
    expect(items.map((i) => i.id)).not.toContain("appr-002");
    expect((await listApprovals(ctx(DEV_USER_GAMMA), { subjectType: "payment_intent", subjectId: "pay-x" })).items).toEqual(
      [],
    );
  });

  // RF-170 (#442): create routes open a transaction before the role gate, so their per-role
  // denial matrix runs here under Postgres (GET/vote denials need no DB: handlers.test.ts).
  test.each([
    ["residente", DEV_USER_ZETA],
    ["porteria", DEV_USER_DELTA],
    ["staff", DEV_USER_THETA],
    ["supervisor_seguridad", DEV_USER_KAPPA],
    ["director", DEV_USER_ETA],
    ["revisor_fiscal", DEV_USER_EPSILON],
    ["accountant", DEV_USER_IOTA],
  ])("POST /v1/governance/approvals denies %s with 403 forbidden_role", async (_role, user) => {
    const res = await app.handle(
      new Request("http://localhost/v1/governance/approvals", {
        method: "POST",
        headers: { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": user },
      }),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  // Same denied set as POST /approvals: the matrix gives both creates to council shell + admin_ph.
  test.each([
    ["residente", DEV_USER_ZETA],
    ["porteria", DEV_USER_DELTA],
    ["staff", DEV_USER_THETA],
    ["supervisor_seguridad", DEV_USER_KAPPA],
    ["director", DEV_USER_ETA],
    ["revisor_fiscal", DEV_USER_EPSILON],
    ["accountant", DEV_USER_IOTA],
  ])("POST /v1/governance/approval-requests denies %s with 403 forbidden_role", async (_role, user) => {
    const res = await app.handle(
      new Request("http://localhost/v1/governance/approval-requests", {
        method: "POST",
        headers: { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": user },
      }),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("store rejects a half subject filter instead of silently ignoring it", async () => {
    await expect(
      listApprovals(ctx(DEV_USER_GAMMA), { subjectType: "document_asset" }),
    ).rejects.toMatchObject({ code: "invalid_subject" });
    await expect(
      listApprovals(ctx(DEV_USER_GAMMA), { subjectId: "doc-anchored-1" }),
    ).rejects.toMatchObject({ code: "invalid_subject" });
    await expect(
      listApprovals(ctx(DEV_USER_GAMMA), { subjectType: "DocumentAsset", subjectId: "doc-anchored-1" }),
    ).rejects.toMatchObject({ code: "invalid_subject" });
  });
});
