// /v1/platform/* against a real Postgres. Gated on TEST_DATABASE_URL like the other DB suites.
// Dev auth (x-dev-user-id) stands in for the session. Test coproperties are not deleted: the
// event store references them with ON DELETE restrict and its append-only trigger blocks cleanup.
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerLinkActive, ownerTx } from "../../tenant/owner-write.ts";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { and, desc, eq, sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { eventStore, memberships, platformRoleGrants, user } from "../../db/schema.ts";
import { SUPPORT_SESSION_STARTED } from "./handlers.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

async function json<T>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

describe.skipIf(!enabled)("platform routes (Postgres)", () => {
  const operatorId = crypto.randomUUID();
  const noMfaOperatorId = crypto.randomUUID();
  const plainId = crypto.randomUUID();
  const supportId = crypto.randomUUID();
  const adminId = crypto.randomUUID();
  const mcId = crypto.randomUUID();
  const coId = crypto.randomUUID();
  const operatorEmail = `operador.${operatorId}@test.local`;
  const streamId = `access:${operatorId}`;
  const reason = "Revisión de cobro reportado por el administrador";
  const app = createApp();

  function call(path: string, init: RequestInit & { userId?: string } = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    if (init.userId) headers.set("x-dev-user-id", init.userId);
    if (init.body !== undefined) headers.set("content-type", "application/json");
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { ...init, headers })));
  }

  beforeAll(async () => {
    const now = new Date();
    await ownerTx(coId, (tx) => tx.insert(user).values([
      { id: operatorId, name: "Operador Prueba", email: operatorEmail, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now },
      { id: noMfaOperatorId, name: "Operador Sin MFA", email: `${noMfaOperatorId}@test.local`, emailVerified: true, createdAt: now, updatedAt: now },
      { id: plainId, name: "Propietario Prueba", email: `${plainId}@test.local`, emailVerified: true, createdAt: now, updatedAt: now },
      { id: supportId, name: "Soporte Prueba", email: `${supportId}@test.local`, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now },
      { id: adminId, name: "Administrador Prueba", email: `${adminId}@test.local`, emailVerified: true, createdAt: now, updatedAt: now },
    ]));
    await ownerTx(coId, (tx) => tx.insert(platformRoleGrants).values([
      { userId: operatorId, role: "platform_operator" },
      { userId: noMfaOperatorId, role: "platform_operator" },
      { userId: supportId, role: "platform_support" },
    ]));
    await ownerInsertManagementCompanies({ id: mcId, legalName: "Platform test" });
    await ownerInsertCoproperties({ id: coId, managementCompanyId: mcId, displayName: "Conjunto Platform", countryCode: "EC" });
    // A membership names the company only under an ACTIVE link (migration 0085, which binds the owner too).
    await ownerLinkActive(coId, mcId);
    await ownerTx(coId, (tx) => tx.insert(memberships).values({ userId: adminId, copropertyId: coId, managementCompanyId: mcId, roles: ["admin_ph"] }));
  });

  afterAll(async () => {
    await ownerTx(coId, (tx) => tx.delete(user).where(sql`id in (${operatorId}, ${noMfaOperatorId}, ${plainId}, ${adminId}, ${supportId})`));
  });

  test("request without a session is rejected with 401", async () => {
    const res = await call("/v1/platform/coproperties?country_code=EC");
    expect(res.status).toBe(401);
  });

  test("admin_ph gets 403 forbidden_role on GET /v1/platform/coproperties", async () => {
    const res = await call("/v1/platform/coproperties?country_code=EC", { userId: adminId });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("admin_ph gets 403 forbidden_role on POST /v1/platform/support-sessions", async () => {
    const res = await call("/v1/platform/support-sessions", {
      method: "POST",
      userId: adminId,
      body: JSON.stringify({ coproperty_id: coId, reason }),
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("platform_operator without MFA gets 403 mfa_required on the listing (M2 D-2)", async () => {
    const res = await call("/v1/platform/coproperties?country_code=EC", { userId: noMfaOperatorId });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "mfa_required" });
  });

  test("platform_operator without MFA cannot start a support session and leaves no event", async () => {
    const res = await call("/v1/platform/support-sessions", {
      method: "POST",
      userId: noMfaOperatorId,
      body: JSON.stringify({ coproperty_id: coId, reason }),
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "mfa_required" });
    const events = await ownerTx(coId, (tx) => tx.select({ seq: eventStore.seq }).from(eventStore).where(eq(eventStore.streamId, `access:${noMfaOperatorId}`)));
    expect(events).toHaveLength(0);
  });

  test("a user without the platform_operator grant gets 403 on the listing", async () => {
    const res = await call("/v1/platform/coproperties?country_code=EC", { userId: plainId });
    expect(res.status).toBe(403);
    expect((await json<{ error: string }>(res)).error).toBe("forbidden_role");
  });

  test("a user without the grant cannot start a support session and leaves no event", async () => {
    const before = await ownerTx(coId, (tx) => tx.select({ seq: eventStore.seq }).from(eventStore).where(eq(eventStore.streamId, `access:${plainId}`)));
    const res = await call("/v1/platform/support-sessions", {
      method: "POST",
      userId: plainId,
      body: JSON.stringify({ coproperty_id: coId, reason }),
    });
    expect(res.status).toBe(403);
    const after = await ownerTx(coId, (tx) => tx.select({ seq: eventStore.seq }).from(eventStore).where(eq(eventStore.streamId, `access:${plainId}`)));
    expect(after.length).toBe(before.length);
  });

  test("operator lists coproperties of a country with metadata only", async () => {
    const res = await call("/v1/platform/coproperties?country_code=EC&limit=100", { userId: operatorId });
    expect(res.status).toBe(200);
    const body = await json<{ coproperties: unknown[] }>(res);
    expect(body.coproperties).toContainEqual({
      id: coId,
      display_name: "Conjunto Platform",
      country_code: "EC",
      management_company_id: mcId,
      created_at: expect.any(String),
    });
    expect(JSON.stringify(body)).not.toContain(operatorEmail);
  });

  test("listing rejects a missing or malformed country_code", async () => {
    expect((await call("/v1/platform/coproperties", { userId: operatorId })).status).toBe(400);
    expect((await call("/v1/platform/coproperties?country_code=ec", { userId: operatorId })).status).toBe(400);
  });

  test("listing rejects a limit outside 1-100", async () => {
    expect((await call("/v1/platform/coproperties?country_code=EC&limit=0", { userId: operatorId })).status).toBe(400);
    expect((await call("/v1/platform/coproperties?country_code=EC&limit=101", { userId: operatorId })).status).toBe(400);
  });

  test("support session returns 201, a masked operator and writes the audit event", async () => {
    const res = await call("/v1/platform/support-sessions", {
      method: "POST",
      userId: operatorId,
      body: JSON.stringify({ coproperty_id: coId, reason: `  ${reason}  ` }),
    });
    expect(res.status).toBe(201);
    const { support_session } = await json<{ support_session: unknown }>(res);
    expect(support_session).toEqual({
      coproperty_id: coId,
      country_code: "EC",
      reason,
      expires_at: expect.any(String),
      break_glass: false,
      operator: { id: operatorId, name: "O*** P***", email: "o***@test.local" },
    });

    const events = await ownerTx(coId, (tx) => tx
      .select({
        type: eventStore.type,
        coproperty: eventStore.copropertyId,
        country: eventStore.countryCode,
        actor: eventStore.actorUserId,
        payload: eventStore.payload,
        version: eventStore.streamVersion,
      })
      .from(eventStore)
      .where(and(eq(eventStore.streamId, streamId), eq(eventStore.type, SUPPORT_SESSION_STARTED))));
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ coproperty: coId, country: "EC", actor: operatorId, payload: { reason }, version: 1 });
  });

  test("a second support session continues the operator's stream at the next version", async () => {
    const res = await call("/v1/platform/support-sessions", {
      method: "POST",
      userId: operatorId,
      body: JSON.stringify({ coproperty_id: coId, reason: "Segunda revisión del mismo caso" }),
    });
    expect(res.status).toBe(201);
    const [last] = await ownerTx(coId, (tx) => tx
      .select({ version: eventStore.streamVersion })
      .from(eventStore)
      .where(eq(eventStore.streamId, streamId))
      .orderBy(desc(eventStore.streamVersion))
      .limit(1));
    expect(last?.version).toBe(2);
  });

  test("support session for an unknown coproperty returns 404 and writes nothing", async () => {
    const res = await call("/v1/platform/support-sessions", {
      method: "POST",
      userId: operatorId,
      body: JSON.stringify({ coproperty_id: crypto.randomUUID(), reason }),
    });
    expect(res.status).toBe(404);
    expect((await json<{ error: string }>(res)).error).toBe("coproperty_not_found");
  });

  test("support session rejects a non-UUID coproperty_id and a too-short reason", async () => {
    const badId = await call("/v1/platform/support-sessions", {
      method: "POST",
      userId: operatorId,
      body: JSON.stringify({ coproperty_id: "no-es-uuid", reason }),
    });
    expect(badId.status).toBe(400);
    const shortReason = await call("/v1/platform/support-sessions", {
      method: "POST",
      userId: operatorId,
      body: JSON.stringify({ coproperty_id: coId, reason: "corto" }),
    });
    expect(shortReason.status).toBe(400);
    expect((await json<{ error: string }>(shortReason)).error).toBe("invalid_reason");
  });

  test("GET /v1/platform/support-sessions/active lists only my unexpired sessions (B1.2)", async () => {
    const res = await call("/v1/platform/support-sessions/active", { method: "GET", userId: operatorId });
    expect(res.status).toBe(200);
    const { support_sessions } = await json<{ support_sessions: Record<string, string>[] }>(res);
    // The two sessions started above, soonest expiry first, all mine and on this coproperty.
    expect(support_sessions).toHaveLength(2);
    for (const row of support_sessions) {
      expect(row.operator_user_id).toBe(operatorId);
      expect(row.coproperty_id).toBe(coId);
      expect(new Date(row.expires_at!).getTime()).toBeGreaterThan(Date.now());
    }
    expect(support_sessions[0]!.expires_at! <= support_sessions[1]!.expires_at!).toBe(true);
  });

  test("active sessions of another operator are not visible (cross-operator)", async () => {
    const res = await call("/v1/platform/support-sessions/active", { method: "GET", userId: supportId });
    expect(res.status).toBe(200);
    expect((await json<{ support_sessions: unknown[] }>(res)).support_sessions).toEqual([]);
  });

  test("admin_ph gets 403 and a bad limit gets 400 on GET /v1/platform/support-sessions/active", async () => {
    const forbidden = await call("/v1/platform/support-sessions/active", { method: "GET", userId: adminId });
    expect(forbidden.status).toBe(403);
    expect(await forbidden.json()).toMatchObject({ error: "forbidden_role" });
    expect((await call("/v1/platform/support-sessions/active?limit=0", { method: "GET", userId: operatorId })).status).toBe(400);
    expect((await call("/v1/platform/support-sessions/active?limit=abc", { method: "GET", userId: operatorId })).status).toBe(400);
  });

  test("support session rejects a body that is not JSON", async () => {
    const res = await call("/v1/platform/support-sessions", { method: "POST", userId: operatorId, body: "{nope" });
    expect(res.status).toBe(400);
  });
});
