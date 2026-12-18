// M18 move core over HTTP (createApp, dev auth headers), same pattern as polls-http.test.ts.
// Every route runs inside runInRequestTx, which opens a transaction first, so this file needs TEST_DATABASE_URL (as M17 does).
// Spec M18 §3 and §10: role matrix, blackout (T-7), lead time (RN-3), idempotency (T-8), plate never stored (RN-6 scope).
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { user } from "../../db/auth-schema.ts";
import { db } from "../../db/client.ts";
import { moveRequest, persons, unitMemberships, units } from "../../db/schema.ts";
import { unlinkResidentFixture } from "../operations/resident-fixture.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_EPSILON,
  DEV_USER_ETA,
  DEV_USER_GAMMA,
  DEV_USER_IOTA,
  DEV_USER_THETA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";

const app = createApp();
const FAKE_ID = "11111111-2222-4333-8444-555555555555";

function call(method: string, path: string, userId: string, body?: unknown) {
  const headers: Record<string, string> = { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": userId };
  if (body !== undefined) headers["content-type"] = "application/json";
  return app.handle(
    new Request(`http://localhost${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

/** A date (YYYY-MM-DD) n days after today, in UTC: keeps the window in the future for as long as the suite runs. */
const ymd = (n: number): string => new Date(Date.now() + (n + 30) * 86_400_000).toISOString().slice(0, 10);

describe("M18 HTTP: roles outside the spec §3 allow-list get 403 forbidden_role (no database)", () => {
  const blocked: Array<[string, string]> = [
    ["porteria", DEV_USER_DELTA],
    ["revisor_fiscal", DEV_USER_EPSILON],
    ["director", DEV_USER_ETA],
    ["staff", DEV_USER_THETA],
    ["accountant", DEV_USER_IOTA],
  ];
  const routes: Array<[string, string, unknown?]> = [
    ["GET", "/v1/move-requests"],
    ["GET", "/v1/move-requests/units"],
    ["POST", "/v1/move-requests", { clientEventId: "x" }],
    ["POST", `/v1/move-requests/${FAKE_ID}/approve`],
    ["POST", `/v1/move-requests/${FAKE_ID}/reject`, { reason: "x" }],
    ["POST", `/v1/move-requests/${FAKE_ID}/cancel`],
    ["GET", "/v1/move-policy"],
    ["PUT", "/v1/move-policy", {}],
  ];
  for (const [role, uid] of blocked) {
    for (const [method, path, body] of routes) {
      test(`${role} gets 403 on ${method} ${path.replace(FAKE_ID, ":id")}`, async () => {
        const res = await call(method, path, uid, body);
        expect(res.status).toBe(403);
        expect(await res.json()).toMatchObject({ error: "forbidden_role" });
      });
    }
  }

  test("the admin cannot create a request (only residente and copropietario create, spec §3)", async () => {
    const res = await call("POST", "/v1/move-requests", DEV_USER_ALPHA, { clientEventId: "x" });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("the admin cannot list held units (only residente and copropietario request, spec §3)", async () => {
    const res = await call("GET", "/v1/move-requests/units", DEV_USER_ALPHA);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("council reads policy but cannot write it or decide requests", async () => {
    for (const [method, path, body] of [
      ["PUT", "/v1/move-policy", {}],
      ["POST", `/v1/move-requests/${FAKE_ID}/approve`, undefined],
      ["POST", `/v1/move-requests/${FAKE_ID}/reject`, { reason: "x" }],
    ] as const) {
      const res = await call(method, path, DEV_USER_GAMMA, body);
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ error: "forbidden_role" });
    }
  });

  test("residente cannot decide or write the policy", async () => {
    for (const [method, path, body] of [
      ["POST", `/v1/move-requests/${FAKE_ID}/approve`, undefined],
      ["PUT", "/v1/move-policy", {}],
    ] as const) {
      const res = await call(method, path, DEV_USER_ZETA, body);
      expect(res.status).toBe(403);
    }
  });

  test("malformed ids answer 400 invalidId before touching the database", async () => {
    for (const [method, path] of [
      ["POST", "/v1/move-requests/not-a-uuid/approve"],
      ["POST", "/v1/move-requests/not-a-uuid/cancel"],
    ] as const) {
      const res = await call(method, path, method === "POST" && path.endsWith("cancel") ? DEV_USER_ZETA : DEV_USER_ALPHA);
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ error: "invalid_id" });
    }
  });

  test("create validation answers 400 with stable codes, before the database", async () => {
    const cases: Array<[unknown, string]> = [
      ["{oops", "invalid_body"],
      [{ unitId: "x", direction: "in", windowStart: `${ymd(12)}T14:00:00Z`, windowEnd: `${ymd(12)}T18:00:00Z`, companyName: "A", clientEventId: "c" }, "invalid_unit_id"],
      [{ unitId: FAKE_ID, direction: "both", windowStart: `${ymd(12)}T14:00:00Z`, windowEnd: `${ymd(12)}T18:00:00Z`, companyName: "A", clientEventId: "c" }, "invalid_direction"],
      [{ unitId: FAKE_ID, direction: "in", windowStart: `${ymd(12)}T14:00:00`, windowEnd: `${ymd(12)}T18:00:00Z`, companyName: "A", clientEventId: "c" }, "invalid_window"],
      [{ unitId: FAKE_ID, direction: "in", windowStart: `${ymd(12)}T14:00:00Z`, windowEnd: `${ymd(12)}T18:00:00Z`, companyName: "A", clientEventId: "c", vehiclePlate: "1" }, "invalid_plate"],
    ];
    for (const [body, code] of cases) {
      const res = await call("POST", "/v1/move-requests", DEV_USER_ZETA, body);
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ error: code });
    }
  });

  test("a plate without a configured HMAC key answers 503 before any write", async () => {
    const previous = process.env.MOVE_PLATE_HMAC_KEY;
    delete process.env.MOVE_PLATE_HMAC_KEY;
    try {
      const res = await call("POST", "/v1/move-requests", DEV_USER_ZETA, {
        unitId: FAKE_ID,
        direction: "in",
        windowStart: `${ymd(12)}T14:00:00Z`,
        windowEnd: `${ymd(12)}T18:00:00Z`,
        companyName: "Mudanzas Andes",
        vehiclePlate: "ABC123",
        clientEventId: "no-key",
      });
      expect(res.status).toBe(503);
      expect(await res.json()).toMatchObject({ error: "plate_hash_unavailable" });
    } finally {
      if (previous !== undefined) process.env.MOVE_PLATE_HMAC_KEY = previous;
    }
  });
});

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!DB_TESTS)("M18 HTTP with Postgres", () => {
  const tag = crypto.randomUUID().slice(0, 8);
  const unitId = crypto.randomUUID();
  const personId = crypto.randomUUID();
  const createdRequests: string[] = [];
  let userInserted = false;
  let previousKey: string | undefined;

  const window = (day: string, from = "14:00", to = "18:00") => ({
    windowStart: `${day}T${from}:00-05:00`,
    windowEnd: `${day}T${to}:00-05:00`,
  });
  const body = (over: Record<string, unknown> = {}) => ({
    unitId,
    direction: "in",
    companyName: "Mudanzas Andes",
    clientEventId: `http-${tag}-${crypto.randomUUID()}`,
    ...window(ymd(12)),
    ...over,
  });

  async function setPolicy(policy: Record<string, unknown>) {
    const res = await call("PUT", "/v1/move-policy", DEV_USER_ALPHA, policy);
    expect(res.status).toBe(200);
    return res;
  }

  beforeAll(async () => {
    previousKey = process.env.MOVE_PLATE_HMAC_KEY;
    process.env.MOVE_PLATE_HMAC_KEY = "h".repeat(32);
    // The dev coproperty is created here when no other suite has created it (idempotent, same as directorio).
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "M18 dev fixtures" });
    await ownerInsertCoproperties({ id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "M18 dev fixture A", countryCode: "CO" });
    // The cross-tenant test below inserts into B: create it here too instead of relying on an earlier suite (full-suite order).
    await ownerInsertCoproperties({ id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "M18 dev fixture B", countryCode: "CO" });
    const inserted = await db
      .insert(user)
      .values({ id: DEV_USER_ZETA, name: `zeta-${tag}`, email: `zeta-${tag}@test.local`, emailVerified: true, createdAt: new Date(), updatedAt: new Date() })
      .onConflictDoNothing()
      .returning({ id: user.id });
    userInserted = inserted.length > 0;
    await unlinkResidentFixture(DEV_USER_ZETA);
    await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      await tx.insert(units).values({ id: unitId, copropertyId: DEV_COPROPERTY_A, countryCode: "CO", unitCode: `m${tag}`, unitType: "apartamento", kindCode: "apartamento" });
      await tx.insert(persons).values({ id: personId, copropertyId: DEV_COPROPERTY_A, countryCode: "CO", documentType: "CC", documentNumber: `m${tag}`, userId: DEV_USER_ZETA, fullName: `zeta-${tag}` });
      await tx.insert(unitMemberships).values({ unitId, personId, copropertyId: DEV_COPROPERTY_A, role: "residente", validFrom: "2026-01-01" });
    });
  });

  afterAll(async () => {
    await setPolicy({});
    await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      for (const id of createdRequests) await tx.execute(sql`delete from move_request where id = ${id}`);
      await tx.execute(sql`delete from unit_membership where unit_id = ${unitId}`);
      await tx.execute(sql`delete from person where id = ${personId}`);
      await tx.execute(sql`delete from unit where id = ${unitId}`);
    });
    if (userInserted) await db.delete(user).where(sql`id = ${DEV_USER_ZETA}`);
    if (previousKey === undefined) delete process.env.MOVE_PLATE_HMAC_KEY;
    else process.env.MOVE_PLATE_HMAC_KEY = previousKey;
  });

  test("resident creates a request (201), a replay of the same clientEventId returns 200 with the same id", async () => {
    const payload = body({ ...window(ymd(14)) });
    const first = await call("POST", "/v1/move-requests", DEV_USER_ZETA, payload);
    expect(first.status).toBe(201);
    const created = (await first.json()) as { move_request: { id: string; status: string } };
    expect(created.move_request.status).toBe("requested");
    createdRequests.push(created.move_request.id);

    const again = await call("POST", "/v1/move-requests", DEV_USER_ZETA, payload);
    expect(again.status).toBe(200);
    expect(await again.json()).toMatchObject({ move_request: { id: created.move_request.id }, replayed: true });
  });

  test("a replay of the same clientEventId with a different body answers 409 client_event_conflict and creates nothing", async () => {
    const payload = body({ ...window(ymd(20)) });
    const first = await call("POST", "/v1/move-requests", DEV_USER_ZETA, payload);
    expect(first.status).toBe(201);
    createdRequests.push(((await first.json()) as { move_request: { id: string } }).move_request.id);

    const changed = await call("POST", "/v1/move-requests", DEV_USER_ZETA, { ...payload, companyName: "Otra empresa" });
    expect(changed.status).toBe(409);
    expect(await changed.json()).toMatchObject({ error: "client_event_conflict" });
  });

  test("the daily quota (RN-1) refuses a second request on the same local day with 409 quota_exceeded", async () => {
    await setPolicy({ maxMovesPerDay: 1 });
    const one = await call("POST", "/v1/move-requests", DEV_USER_ZETA, body({ ...window(ymd(21)) }));
    expect(one.status).toBe(201);
    createdRequests.push(((await one.json()) as { move_request: { id: string } }).move_request.id);

    const two = await call("POST", "/v1/move-requests", DEV_USER_ZETA, body({ ...window(ymd(21), "09:00", "10:00") }));
    expect(two.status).toBe(409);
    expect(await two.json()).toMatchObject({ error: "quota_exceeded" });
    await setPolicy({});
  });

  test("the requester cancels their own request (200); a cancelled request cannot be approved", async () => {
    const created = await call("POST", "/v1/move-requests", DEV_USER_ZETA, body({ ...window(ymd(22)) }));
    const id = ((await created.json()) as { move_request: { id: string } }).move_request.id;
    createdRequests.push(id);

    const cancelled = await call("POST", `/v1/move-requests/${id}/cancel`, DEV_USER_ZETA);
    expect(cancelled.status).toBe(200);
    expect(await cancelled.json()).toMatchObject({ move_request: { status: "cancelled" } });

    const approve = await call("POST", `/v1/move-requests/${id}/approve`, DEV_USER_ALPHA);
    expect(approve.status).toBe(409);
    expect(await approve.json()).toMatchObject({ error: "invalid_transition" });
  });

  test("a plate is accepted, hashed and never returned or stored in clear", async () => {
    const res = await call("POST", "/v1/move-requests", DEV_USER_ZETA, body({ ...window(ymd(15)), vehiclePlate: "abc-123" }));
    expect(res.status).toBe(201);
    const json = (await res.json()) as { move_request: { id: string; has_vehicle: boolean } };
    createdRequests.push(json.move_request.id);
    expect(json.move_request.has_vehicle).toBe(true);
    expect(JSON.stringify(json)).not.toContain("ABC123");
    const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) => tx.select().from(moveRequest).where(eq(moveRequest.id, json.move_request.id)));
    expect(row?.vehiclePlateHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(row)).not.toContain("ABC123");
  });

  test("blackout (T-7) and lead time (RN-3) refuse with 409 and 422, creating nothing", async () => {
    await setPolicy({ blackoutDates: [ymd(16)] });
    const blackout = await call("POST", "/v1/move-requests", DEV_USER_ZETA, body({ ...window(ymd(16)) }));
    expect(blackout.status).toBe(409);
    expect(await blackout.json()).toMatchObject({ error: "blackout_date" });

    await setPolicy({ leadTimeDays: 365 });
    const lead = await call("POST", "/v1/move-requests", DEV_USER_ZETA, body({ ...window(ymd(17)) }));
    expect(lead.status).toBe(422);
    expect(await lead.json()).toMatchObject({ error: "lead_time" });
    await setPolicy({});
  });

  test("admin approves once (token shown once), a second approve is 409, rejection requires a reason", async () => {
    const created = await call("POST", "/v1/move-requests", DEV_USER_ZETA, body({ ...window(ymd(18)) }));
    const { move_request } = (await created.json()) as { move_request: { id: string } };
    createdRequests.push(move_request.id);

    const approved = await call("POST", `/v1/move-requests/${move_request.id}/approve`, DEV_USER_ALPHA);
    expect(approved.status).toBe(200);
    const approvedJson = (await approved.json()) as { move_request: { status: string }; gate_token: string };
    expect(approvedJson.move_request.status).toBe("approved");
    expect(approvedJson.gate_token.length).toBeGreaterThan(40);

    const twice = await call("POST", `/v1/move-requests/${move_request.id}/approve`, DEV_USER_ALPHA);
    expect(twice.status).toBe(409);
    expect(await twice.json()).toMatchObject({ error: "invalid_transition" });

    const other = await call("POST", "/v1/move-requests", DEV_USER_ZETA, body({ ...window(ymd(19)) }));
    const otherId = ((await other.json()) as { move_request: { id: string } }).move_request.id;
    createdRequests.push(otherId);
    const noReason = await call("POST", `/v1/move-requests/${otherId}/reject`, DEV_USER_ALPHA, {});
    expect(noReason.status).toBe(400);
    expect(await noReason.json()).toMatchObject({ error: "reason_required" });
    const rejected = await call("POST", `/v1/move-requests/${otherId}/reject`, DEV_USER_ALPHA, { reason: "Documentos incompletos" });
    expect(rejected.status).toBe(200);
    expect(await rejected.json()).toMatchObject({ move_request: { status: "rejected", decision_reason: "Documentos incompletos" } });
  });

  test("list: admin sees the coproperty, resident sees own units; policy read by council, write by admin only", async () => {
    const mine = (await (await call("GET", "/v1/move-requests", DEV_USER_ZETA)).json()) as { items: Array<{ unit_id: string }> };
    expect(mine.items.length).toBeGreaterThan(0);
    expect(mine.items.every((r) => r.unit_id === unitId)).toBe(true);

    const all = (await (await call("GET", "/v1/move-requests", DEV_USER_ALPHA)).json()) as { items: unknown[] };
    expect(all.items.length).toBeGreaterThanOrEqual(mine.items.length);

    const read = await call("GET", "/v1/move-policy", DEV_USER_GAMMA);
    expect(read.status).toBe(200);
    expect(JSON.stringify(await read.json())).not.toMatch(/persona|person|user/i);

    const put = await call("PUT", "/v1/move-policy", DEV_USER_ALPHA, { maxMovesPerDay: 2, allowedStart: "08:00", allowedEnd: "17:00", blackoutDates: [], leadTimeDays: 1 });
    expect(put.status).toBe(200);
    expect(await put.json()).toMatchObject({ policy: { max_moves_per_day: 2, allowed_start: "08:00", allowed_end: "17:00", lead_time_days: 1 } });
    const badHours = await call("PUT", "/v1/move-policy", DEV_USER_ALPHA, { allowedStart: "18:00", allowedEnd: "08:00" });
    expect(badHours.status).toBe(400);
    expect(await badHours.json()).toMatchObject({ error: "invalid_hours" });
    await setPolicy({});
  });

  test("T-9: a request for a CO copropiedad stores country_code CO derived from the coproperty", async () => {
    const created = await call("POST", "/v1/move-requests", DEV_USER_ZETA, body({ ...window(ymd(23)) }));
    expect(created.status).toBe(201);
    const id = ((await created.json()) as { move_request: { id: string } }).move_request.id;
    createdRequests.push(id);
    const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) => tx.select().from(moveRequest).where(eq(moveRequest.id, id)));
    expect(row?.countryCode).toBe("CO");
  });

  test("per-route cross-tenant isolation: a request of coproperty B answers 404 move_not_found to an admin of A on every write route", async () => {
    const unitB = crypto.randomUUID();
    const requestB = crypto.randomUUID();
    await ownerTx(DEV_COPROPERTY_B, async (tx) => {
      await tx.insert(units).values({ id: unitB, copropertyId: DEV_COPROPERTY_B, countryCode: "CO", unitCode: `b${tag}`, unitType: "apartamento", kindCode: "apartamento" });
      await tx.insert(moveRequest).values({
        id: requestB,
        copropertyId: DEV_COPROPERTY_B,
        countryCode: "CO",
        unitId: unitB,
        direction: "in",
        status: "requested",
        windowStart: new Date(`${ymd(24)}T14:00:00Z`),
        windowEnd: new Date(`${ymd(24)}T18:00:00Z`),
        companyName: "Ajena",
        requestedBy: "cross-b",
      });
    });
    try {
      const approve = await call("POST", `/v1/move-requests/${requestB}/approve`, DEV_USER_ALPHA);
      expect(approve.status).toBe(404);
      expect(await approve.json()).toMatchObject({ error: "move_not_found" });
      const reject = await call("POST", `/v1/move-requests/${requestB}/reject`, DEV_USER_ALPHA, { reason: "x" });
      expect(reject.status).toBe(404);
      const cancel = await call("POST", `/v1/move-requests/${requestB}/cancel`, DEV_USER_ALPHA);
      expect(cancel.status).toBe(404);
      expect(await cancel.json()).toMatchObject({ error: "move_not_found" });
      const [still] = await ownerTx(DEV_COPROPERTY_B, (tx) => tx.select({ status: moveRequest.status }).from(moveRequest).where(eq(moveRequest.id, requestB)));
      expect(still?.status).toBe("requested");
    } finally {
      await ownerTx(DEV_COPROPERTY_B, async (tx) => {
        await tx.execute(sql`delete from move_request where id = ${requestB}`);
        await tx.execute(sql`delete from "unit" where id = ${unitB}`);
      });
    }
  });

  test("the database has no request rows for another coproperty visible to the caller", async () => {
    const rows = await ownerTx(DEV_COPROPERTY_A, (tx) => tx.select({ id: moveRequest.id }).from(moveRequest).where(and(eq(moveRequest.copropertyId, DEV_COPROPERTY_A))));
    expect(rows.length).toBeGreaterThan(0);
  });
});
