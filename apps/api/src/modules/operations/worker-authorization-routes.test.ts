// M72 HTTP routes over Postgres (FORCE RLS). Dev users from the dev store: ZETA resident of DEV unit A, ALPHA admin of A,
// BETA admin of B, DELTA portería of A. Covers role gates, the strict field allow-list (RN-9 canary), the request ->
// approval -> check -> entry/exit -> revoke flow, the exception path, idempotency, cross-tenant refusal and the
// privacy of every answer and stored row. Needs TEST_DATABASE_URL. No skipIf.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import {
  coproperties,
  managementCompanies,
  persons,
  unitMemberships,
  units,
  user,
  workerSettings,
  worker,
  workerAuthorization,
} from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_DELTA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";

const app = createApp();
const MASTER = "m72-route-test-master-key-0123456789abcdef";
const CANARY = "ZZ+CANARY-RH-MINUTIAE";

const UNIT = randomUUID();
const UNIT_NOT_MINE = randomUUID();
const DOC = String(900_000_000 + Math.floor(Math.random() * 99_999_999));
const seen: string[] = [];

let zetaPersonId: string | null = null;
let zetaMembershipId = "";
const bogotaNow = () => new Date(Date.now() - 5 * 60 * 60 * 1000);
const today = () => bogotaNow().toISOString().slice(0, 10);
const addDays = (days: number) => new Date(Date.parse(`${today()}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const hhmm = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;

/** A daily window of 4 hours around the current Bogota minute, so entry is inside the window at any hour. */
function currentWindow(): { window_start: string; window_end: string } {
  const d = bogotaNow();
  const m = d.getUTCHours() * 60 + d.getUTCMinutes();
  return { window_start: hhmm(Math.max(0, m - 120)), window_end: hhmm(Math.min(1439, m + 120)) };
}

function call(method: "GET" | "POST", path: string, user: string, coId: string, body?: unknown): Promise<Response> {
  return app.handle(
    new Request(`http://localhost${path}`, {
      method,
      headers: { "x-coproperty-id": coId, "x-dev-user-id": user, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  ).then(async (res) => {
    seen.push(await res.clone().text());
    return res;
  });
}

// Test answers are checked field by field with toMatchObject; the parsed shape is not known at compile time.
// biome-ignore lint/suspicious/noExplicitAny: loose JSON answer shape, asserted by each test
type Json = Record<string, any>;
async function json(res: Response): Promise<Json> {
  return (await res.json()) as Json;
}

function requestBody(unitId: string, overrides: Record<string, unknown> = {}) {
  return {
    unit_id: unitId,
    document_type: "CC",
    document_number: DOC,
    first_name: "Ana",
    first_surname: "Prueba",
    service_type: "domestica",
    valid_from: today(),
    valid_to: addDays(30),
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    ...currentWindow(),
    notes: null,
    ...overrides,
  };
}

const gateBody = (authorizationId: string, extra: Record<string, unknown> = {}) => ({
  client_event_id: randomUUID(),
  authorization_id: authorizationId,
  reader: "manual",
  ...extra,
});

beforeAll(async () => {
  process.env.WORKER_DOC_MASTER_KEY = MASTER;
  await db.insert(managementCompanies).values({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." }).onConflictDoNothing();
  await db
    .insert(coproperties)
    .values([
      { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
      { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
    ])
    .onConflictDoNothing();
  for (const [id, name] of [
    [DEV_USER_ALPHA, "Admin Dev A"],
    [DEV_USER_BETA, "Admin Dev B"],
    [DEV_USER_DELTA, "Porteria Dev A"],
    [DEV_USER_ZETA, "Residente Dev A"],
  ] as const) {
    await db.insert(user).values({ id, name, email: `m72-route-${id}@example.test`, createdAt: new Date() }).onConflictDoNothing();
  }
  await ownerTx(DEV_COPROPERTY_A, async (tx) => {
    await tx.insert(units).values([
      { id: UNIT, copropertyId: DEV_COPROPERTY_A, countryCode: "CO", unitCode: `m72-${UNIT}`, unitType: "apartamento", kindCode: "apartamento" },
      { id: UNIT_NOT_MINE, copropertyId: DEV_COPROPERTY_A, countryCode: "CO", unitCode: `m72-${UNIT_NOT_MINE}`, unitType: "apartamento", kindCode: "apartamento" },
    ]);
    // The resident's link to UNIT (M1): person.user_id -> unit_membership, valid since 2000. Reuse a person if one exists.
    const [existing] = await tx
      .select({ id: persons.id })
      .from(persons)
      .where(and(eq(persons.copropertyId, DEV_COPROPERTY_A), eq(persons.userId, DEV_USER_ZETA)))
      .limit(1);
    if (existing) {
      zetaPersonId = null;
      zetaMembershipId = randomUUID();
      await tx.insert(unitMemberships).values({
        id: zetaMembershipId,
        unitId: UNIT,
        personId: existing.id,
        copropertyId: DEV_COPROPERTY_A,
        role: "residente",
        validFrom: "2000-01-01",
      });
      zetaPersonId = existing.id;
    } else {
      zetaPersonId = randomUUID();
      zetaMembershipId = randomUUID();
      await tx.insert(persons).values({
        id: zetaPersonId,
        copropertyId: DEV_COPROPERTY_A,
        countryCode: "CO",
        documentType: "CC",
        documentNumber: `m72-${randomUUID()}`,
        userId: DEV_USER_ZETA,
        fullName: "Residente Dev A",
      });
      await tx.insert(unitMemberships).values({
        id: zetaMembershipId,
        unitId: UNIT,
        personId: zetaPersonId,
        copropertyId: DEV_COPROPERTY_A,
        role: "residente",
        validFrom: "2000-01-01",
      });
    }
    // Admin approval mode for this coproperty: the request waits for ALPHA (D-1 configurable).
    await tx.insert(workerSettings).values({
      copropertyId: DEV_COPROPERTY_A,
      approvalMode: "admin",
      maxValidityDays: 90,
      exitGraceMinutes: 60,
      timezone: "America/Bogota",
    }).onConflictDoUpdate({ target: workerSettings.copropertyId, set: { approvalMode: "admin" } });
  });
});

afterAll(async () => {
  delete process.env.WORKER_DOC_MASTER_KEY;
  await ownerTx(DEV_COPROPERTY_A, async (tx) => {
    await tx.delete(unitMemberships).where(eq(unitMemberships.id, zetaMembershipId));
    if (zetaPersonId !== null) await tx.delete(persons).where(eq(persons.id, zetaPersonId));
    await tx.delete(workerSettings).where(eq(workerSettings.copropertyId, DEV_COPROPERTY_A));
  });
});

describe("M72 routes: role gates and field allow-list (no grant needed)", () => {
  test("a portería user cannot request an authorization: 403 forbidden_role", async () => {
    const res = await call("POST", "/v1/worker-authorizations", DEV_USER_DELTA, DEV_COPROPERTY_A, requestBody(UNIT));
    expect(res.status).toBe(403);
    expect(await json(res)).toMatchObject({ error: "forbidden_role" });
  });

  test("only the administration approves: a resident gets 403 on approve", async () => {
    const res = await call("POST", `/v1/worker-authorizations/${randomUUID()}/approve`, DEV_USER_ZETA, DEV_COPROPERTY_A);
    expect(res.status).toBe(403);
    expect(await json(res)).toMatchObject({ error: "forbidden_role" });
  });

  test("a resident cannot use the gate: 403 on worker-check", async () => {
    const res = await call("POST", "/v1/porteria/worker-check", DEV_USER_ZETA, DEV_COPROPERTY_A, { document_type: "CC", document_number: DOC, first_name: "Ana", first_surname: "Prueba", reader: "manual" });
    expect(res.status).toBe(403);
  });

  test("RN-9: a body with raw scan, RH or minutiae fields is refused with invalid_field and echoes nothing", async () => {
    const res = await call("POST", "/v1/porteria/worker-check", DEV_USER_DELTA, DEV_COPROPERTY_A, {
      document_type: "CC",
      document_number: DOC,
      first_name: "Ana",
      first_surname: "Prueba",
      reader: "pdf417_cedula",
      raw: `PubDSK_1|${DOC}|${CANARY}`,
      rh: CANARY,
      minutiae: CANARY,
      birth_date: "2001-01-01",
    });
    expect(res.status).toBe(400);
    expect(await json(res)).toMatchObject({ error: "invalid_field" });
    expect(seen.at(-1)).not.toContain(CANARY);
  });

  test("the request route also refuses a key outside the schema", async () => {
    const res = await call("POST", "/v1/worker-authorizations", DEV_USER_ZETA, DEV_COPROPERTY_A, { ...requestBody(UNIT), blood_type: CANARY });
    expect(res.status).toBe(400);
    expect(await json(res)).toMatchObject({ error: "invalid_field" });
    expect(seen.at(-1)).not.toContain(CANARY);
  });

  test("without the master key the worker routes answer 503 and store nothing", async () => {
    const saved = process.env.WORKER_DOC_MASTER_KEY;
    process.env.WORKER_DOC_MASTER_KEY = "";
    try {
      const res = await call("POST", "/v1/worker-authorizations", DEV_USER_ZETA, DEV_COPROPERTY_A, requestBody(UNIT));
      expect(res.status).toBe(503);
      expect(await json(res)).toMatchObject({ error: "invalid_pepper" });
    } finally {
      process.env.WORKER_DOC_MASTER_KEY = saved;
    }
  });
});

describe("M72 routes: resident request, administration decision, gate, revocation (Postgres)", () => {
  let authId = "";
  let authWorkerId = "";
  let secondAuthId = "";

  test("a resident requests for a linked unit: 201 requested (admin mode)", async () => {
    const res = await call("POST", "/v1/worker-authorizations", DEV_USER_ZETA, DEV_COPROPERTY_A, requestBody(UNIT));
    expect(res.status).toBe(201);
    const body = await json(res);
    expect(body.authorization).toMatchObject({ unit_id: UNIT, status: "requested", approval_mode: "admin" });
    authId = body.authorization.id;
    authWorkerId = body.authorization.worker_id;
  });

  test("a resident cannot request for a unit that is not linked to them: 403", async () => {
    const res = await call("POST", "/v1/worker-authorizations", DEV_USER_ZETA, DEV_COPROPERTY_A, requestBody(UNIT_NOT_MINE));
    expect(res.status).toBe(403);
  });

  test("a second active authorization for the same worker and unit: 409 duplicate", async () => {
    const res = await call("POST", "/v1/worker-authorizations", DEV_USER_ZETA, DEV_COPROPERTY_A, requestBody(UNIT));
    expect(res.status).toBe(409);
    expect(await json(res)).toMatchObject({ error: "duplicate_authorization" });
  });

  test("the administration approves; a second approval is an invalid transition", async () => {
    const ok = await call("POST", `/v1/worker-authorizations/${authId}/approve`, DEV_USER_ALPHA, DEV_COPROPERTY_A);
    expect(ok.status).toBe(200);
    expect((await json(ok)).authorization.status).toBe("approved");
    const again = await call("POST", `/v1/worker-authorizations/${authId}/approve`, DEV_USER_ALPHA, DEV_COPROPERTY_A);
    expect(again.status).toBe(409);
    expect(await json(again)).toMatchObject({ error: "invalid_transition" });
  });

  test("cross-tenant: the admin of B cannot approve A's authorization (404) nor list it", async () => {
    const res = await call("POST", `/v1/worker-authorizations/${authId}/approve`, DEV_USER_BETA, DEV_COPROPERTY_B);
    expect(res.status).toBe(404);
    const list = await json(await call("GET", "/v1/worker-authorizations", DEV_USER_BETA, DEV_COPROPERTY_B));
    expect(list.authorizations).toEqual([]);
  });

  test("the resident lists own unit authorizations; the gate lists the coproperty", async () => {
    const mine = await json(await call("GET", "/v1/worker-authorizations", DEV_USER_ZETA, DEV_COPROPERTY_A));
    expect(mine.authorizations.map((a: { id: string }) => a.id)).toContain(authId);
    const gate = await json(await call("GET", "/v1/worker-authorizations", DEV_USER_DELTA, DEV_COPROPERTY_A));
    expect(gate.authorizations.map((a: { id: string }) => a.id)).toContain(authId);
  });

  test("the portería checks the document: allowed, with the candidate authorization and unit", async () => {
    const res = await call("POST", "/v1/porteria/worker-check", DEV_USER_DELTA, DEV_COPROPERTY_A, {
      document_type: "CC",
      document_number: DOC,
      first_name: "Ana",
      first_surname: "Prueba",
      reader: "manual",
    });
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.allowed).toBe(true);
    expect(body.candidates).toEqual([{ authorization_id: authId, unit_id: UNIT }]);
  });

  test("entry is idempotent by client_event_id; a second open entry is refused", async () => {
    const entry = gateBody(authId);
    const first = await call("POST", "/v1/porteria/worker-entries", DEV_USER_DELTA, DEV_COPROPERTY_A, entry);
    expect(first.status).toBe(201);
    expect(await json(first)).toMatchObject({ kind: "entry", replayed: false });
    const replay = await call("POST", "/v1/porteria/worker-entries", DEV_USER_DELTA, DEV_COPROPERTY_A, entry);
    expect(replay.status).toBe(200);
    expect(await json(replay)).toMatchObject({ replayed: true });
    const second = await call("POST", "/v1/porteria/worker-entries", DEV_USER_DELTA, DEV_COPROPERTY_A, gateBody(authId));
    expect(second.status).toBe(409);
    expect(await json(second)).toMatchObject({ error: "already_inside" });
  });

  test("exit closes the visit once; a second exit is refused", async () => {
    const exit = await call("POST", "/v1/porteria/worker-exits", DEV_USER_DELTA, DEV_COPROPERTY_A, gateBody(authId));
    expect(exit.status).toBe(201);
    expect(await json(exit)).toMatchObject({ kind: "exit" });
    const again = await call("POST", "/v1/porteria/worker-exits", DEV_USER_DELTA, DEV_COPROPERTY_A, gateBody(authId));
    expect(again.status).toBe(409);
    expect(await json(again)).toMatchObject({ error: "not_inside" });
  });

  test("the resident revokes at any time; the gate then refuses entry at once", async () => {
    const revoke = await call("POST", `/v1/worker-authorizations/${authId}/revoke`, DEV_USER_ZETA, DEV_COPROPERTY_A, {});
    expect(revoke.status).toBe(200);
    expect((await json(revoke)).authorization.status).toBe("revoked");
    const check = await json(
      await call("POST", "/v1/porteria/worker-check", DEV_USER_DELTA, DEV_COPROPERTY_A, {
        document_type: "CC",
        document_number: DOC,
        first_name: "Ana",
        first_surname: "Prueba",
        reader: "manual",
      }),
    );
    expect(check).toMatchObject({ allowed: false, reason: "revoked" });
    const denied = await call("POST", "/v1/porteria/worker-entries", DEV_USER_DELTA, DEV_COPROPERTY_A, gateBody(authId));
    expect(denied.status).toBe(403);
    expect(await json(denied)).toMatchObject({ error: "denied", reason: "revoked" });
    const twice = await call("POST", `/v1/worker-authorizations/${authId}/revoke`, DEV_USER_ZETA, DEV_COPROPERTY_A, {});
    expect(twice.status).toBe(409);
  });

  test("an authorization that starts later is refused at the gate, and the portería may except it with a reason", async () => {
    const requested = await call(
      "POST",
      "/v1/worker-authorizations",
      DEV_USER_ZETA,
      DEV_COPROPERTY_A,
      requestBody(UNIT, { valid_from: addDays(5), valid_to: addDays(30) }),
    );
    expect(requested.status).toBe(201);
    secondAuthId = (await json(requested)).authorization.id;
    expect((await call("POST", `/v1/worker-authorizations/${secondAuthId}/approve`, DEV_USER_ALPHA, DEV_COPROPERTY_A)).status).toBe(200);

    const refused = await call("POST", "/v1/porteria/worker-entries", DEV_USER_DELTA, DEV_COPROPERTY_A, gateBody(secondAuthId));
    expect(refused.status).toBe(403);
    expect(await json(refused)).toMatchObject({ error: "denied", reason: "outside_period" });

    const noReason = await call("POST", "/v1/porteria/worker-overrides", DEV_USER_DELTA, DEV_COPROPERTY_A, gateBody(secondAuthId));
    expect(noReason.status).toBe(400);

    const override = await call(
      "POST",
      "/v1/porteria/worker-overrides",
      DEV_USER_DELTA,
      DEV_COPROPERTY_A,
      gateBody(secondAuthId, { reason: "Llegó antes de lo acordado, validó la administración" }),
    );
    expect(override.status).toBe(201);
    expect(await json(override)).toMatchObject({ kind: "override" });
  });

  test("RN-6 log and RN-7 notification: stored rows hold no document number, events reach the resident's stream", async () => {
    const events = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute<{ type: string; payload: unknown }>(
        sql`select type, payload from event_store where coproperty_id = ${DEV_COPROPERTY_A}::uuid and stream_id = ${`worker_authorization:${authId}`} order by stream_version`,
      ),
    );
    const types = events.map((e) => e.type);
    expect(types).toContain("access.worker_authorization.requested.v1");
    expect(types).toContain("access.worker_authorization.approved.v1");
    expect(types).toContain("access.worker_visit.entered.v1");
    expect(types).toContain("access.worker_visit.exited.v1");
    expect(types).toContain("access.worker_visit.denied.v1");
    expect(types).toContain("access.worker_authorization.revoked.v1");

    const stored = await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      const [w] = await tx.select().from(worker).where(eq(worker.id, authWorkerId));
      const [a] = await tx.select().from(workerAuthorization).where(eq(workerAuthorization.id, authId));
      const log = await tx.execute<{ kind: string }>(
        sql`select * from worker_access_event where coproperty_id = ${DEV_COPROPERTY_A}::uuid and authorization_id = ${authId}::uuid`,
      );
      const payloads = await tx.execute<{ payload: unknown }>(
        sql`select payload::text as payload from event_store where coproperty_id = ${DEV_COPROPERTY_A}::uuid and stream_id in (${`worker_authorization:${authId}`}, ${`worker_authorization:${secondAuthId}`})`,
      );
      return { w, a, log, payloads };
    });
    expect(stored.w).toBeDefined();
    expect(stored.w?.documentLookupKey).not.toContain(DOC);
    expect(stored.w?.documentEnc).not.toContain(DOC);
    expect(stored.w?.documentKeyVersion).toBe(1);
    // Entry, exit, then the denied entry after revocation. Replays and "already inside" answers write no row.
    expect(stored.log.map((r) => r.kind)).toEqual(["entry", "exit", "denied"]);
    expect(JSON.stringify(stored.log)).not.toContain(DOC);
    expect(JSON.stringify(stored.payloads)).not.toContain(DOC);
    expect(JSON.stringify(stored.payloads)).not.toContain("Prueba");
  });

  test("privacy: no answer returned by the routes contains the document number or the canary", () => {
    const all = seen.join("\n");
    expect(all).not.toContain(DOC);
    expect(all).not.toContain(CANARY);
  });
});
