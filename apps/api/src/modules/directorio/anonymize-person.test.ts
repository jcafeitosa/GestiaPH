// M1-8 / T-12 (D-M1-3, owner decision 2026-12-18): admin_ph anonymizes a person who left the coproperty and has nothing
// pending; anyone else is refused with 409 and left unchanged. Needs TEST_DATABASE_URL (scripts/test-db.sh): the route
// runs in a request transaction before auth, so without a database every case answers 500.
// The effect and refusal cases call the route with a real Better Auth session, so the database derives the tenant and
// every check runs as gestiaph_app under RLS. Each case gets its own coproperty: rows nobody can attribute block everyone.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { auth } from "../../auth/auth.ts";
import { db } from "../../db/client.ts";
import {
  approvalRequest,
  assets,
  auditLog,
  billingCharges,
  commonArea,
  convivenciaCase,
  convivenciaHearing,
  convivenciaSanction,
  membershipInvitations,
  memberships,
  moveRequest,
  parcel,
  paymentAllocations,
  paymentIntents,
  paymentSettlements,
  persons,
  pqrs,
  reservation,
  sacTicket,
  signEnvelope,
  signSigner,
  staffMembers,
  unitMemberships,
  units,
  user,
  visits,
  workTask,
} from "../../db/schema.ts";
import { env } from "../../env.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_ETA,
  DEV_USER_GAMMA,
  DEV_USER_MU,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { ownerInsertCopropertiesLinked, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import type { DbTx } from "../../tenant/rls.ts";
import { anonymizePerson } from "./service.ts";

const PERSON_ID = "6b1f3c2e-9a4d-4e7b-8c1a-2f5d9e0b7a31";
// runInRequestTx opens a transaction before auth (app.ts), so every test in this file needs TEST_DATABASE_URL.
const enabled = Boolean(process.env.TEST_DATABASE_URL);

beforeEach(() => {
  resetDevTenantStore();
});

const app = createApp();

function req(method: string, path: string, user: string | null): Request {
  const headers: Record<string, string> = { "x-coproperty-id": DEV_COPROPERTY_A };
  if (user) headers["x-dev-user-id"] = user;
  return new Request(`http://localhost${path}`, { method, headers });
}

describe.skipIf(!enabled)("M1-8 T-12: anonymize person route, auth and role (Postgres)", () => {
  test("T-12 no dev user header gives 401", async () => {
    const res = await app.handle(req("POST", `/v1/persons/${PERSON_ID}/anonymize`, null));
    expect(res.status).toBe(401);
  });

  test("T-12 director gets 403 forbidden_role", async () => {
    const res = await app.handle(req("POST", `/v1/persons/${PERSON_ID}/anonymize`, DEV_USER_ETA));
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden_role");
  });

  test("T-12 consejo gets 403 forbidden_role", async () => {
    const res = await app.handle(req("POST", `/v1/persons/${PERSON_ID}/anonymize`, DEV_USER_GAMMA));
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden_role");
  });

  test("T-12 residente gets 403 forbidden_role", async () => {
    const res = await app.handle(req("POST", `/v1/persons/${PERSON_ID}/anonymize`, DEV_USER_ZETA));
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden_role");
  });

  test("T-12 copropietario gets 403 forbidden_role", async () => {
    const res = await app.handle(req("POST", `/v1/persons/${PERSON_ID}/anonymize`, DEV_USER_MU));
    expect(res.status).toBe(403);
  });

  test("T-12 admin_ph with a non-UUID id gets 400 before any query", async () => {
    const res = await app.handle(req("POST", "/v1/persons/nao-e-uuid/anonymize", DEV_USER_ALPHA));
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe("validation_failed");
  });
});

const DAY = 86_400_000;
const LEFT_ON = "2026-06-30";
const BEFORE_LEAVING = new Date("2026-06-10T15:00:00Z");
const AFTER_LEAVING = new Date("2026-09-10T15:00:00Z");
const inDays = (n: number) => new Date(Date.now() + n * DAY);

function only<T>(rows: T[]): T {
  const [row] = rows;
  if (!row || rows.length !== 1) throw new Error(`expected one row, got ${rows.length}`);
  return row;
}

type Fixture = { co: string; unitId: string; unitCode: string; personId: string; userId: string };

describe.skipIf(!enabled)("M1-8 T-12: anonymize person, effect and refusals over HTTP (Postgres)", () => {
  const mcId = crypto.randomUUID();
  const password = "m1-anonymize-test-2026!";
  // The preload turns dev auth on; these cases need the session path. Restored in afterAll.
  const mutableEnv = env as { GESTIAPH_E0_DEV_AUTH: boolean };
  const devAuth = env.GESTIAPH_E0_DEV_AUTH;
  let adminId = "";
  let cookie = "";

  beforeAll(async () => {
    const email = `m1t12-admin-${crypto.randomUUID()}@test.local`;
    const created = await auth.api.signUpEmail({ body: { email, password, name: "Admin M1 T-12" } });
    adminId = created.user.id;
    await db.update(user).set({ emailVerified: true }).where(eq(user.id, adminId));
    const { headers } = await auth.api.signInEmail({ body: { email, password }, returnHeaders: true });
    cookie = headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    await ownerInsertManagementCompanies({ id: mcId, legalName: "M1 T-12" });
    mutableEnv.GESTIAPH_E0_DEV_AUTH = false;
  });

  afterAll(() => {
    mutableEnv.GESTIAPH_E0_DEV_AUTH = devAuth;
  });

  async function newUser(name: string): Promise<string> {
    const id = `m1t12-${crypto.randomUUID()}`;
    await db.insert(user).values({ id, name, email: `${id}@test.local`, emailVerified: true, createdAt: new Date() });
    return id;
  }

  async function newCoproperty(): Promise<string> {
    const co = crypto.randomUUID();
    await ownerInsertCopropertiesLinked({ id: co, managementCompanyId: mcId, displayName: "T12", countryCode: "CO" });
    await ownerTx(co, (tx) =>
      tx.insert(memberships).values({ userId: adminId, copropertyId: co, managementCompanyId: mcId, roles: ["admin_ph"] }),
    );
    return co;
  }

  async function newUnit(co: string, unitCode: string): Promise<string> {
    const id = crypto.randomUUID();
    await ownerTx(co, (tx) =>
      tx.insert(units).values({ id, copropertyId: co, countryCode: "CO", unitCode, unitType: "apartamento", kindCode: "apartamento" }),
    );
    return id;
  }

  async function newPerson(co: string, userId: string | null): Promise<string> {
    const id = crypto.randomUUID();
    await ownerTx(co, (tx) =>
      tx.insert(persons).values({
        id,
        copropertyId: co,
        countryCode: "CO",
        documentType: "CC",
        documentNumber: `DOC-${id.slice(0, 8)}`,
        fullName: "Persona Prueba Uno",
        email: `${id}@example.com`,
        phone: "+57 300 000 0001",
        userId,
      }),
    );
    return id;
  }

  /** A coproperty with one resident who left unit T-101 on LEFT_ON, linked to a login that still has its resident role. */
  async function formerResident(opts: { login?: boolean } = {}): Promise<Fixture> {
    const co = await newCoproperty();
    const unitId = await newUnit(co, "T-101");
    const userId = await newUser("Login Prueba");
    const personId = await newPerson(co, opts.login === false ? null : userId);
    await ownerTx(co, async (tx) => {
      await tx.insert(memberships).values({ userId, copropertyId: co, managementCompanyId: mcId, roles: ["residente"] });
      await tx.insert(unitMemberships).values({ unitId, personId, copropertyId: co, role: "residente", validFrom: "2025-01-01", validTo: LEFT_ON });
    });
    return { co, unitId, unitCode: "T-101", personId, userId };
  }

  const anonymize = (co: string, personId: string) =>
    app.handle(
      new Request(`${env.BETTER_AUTH_URL}/v1/persons/${personId}/anonymize`, {
        method: "POST",
        headers: { cookie, "x-coproperty-id": co, origin: env.WEB_ORIGIN },
      }),
    );

  const personRow = (co: string, id: string) =>
    ownerTx(co, async (tx) => only(await tx.select().from(persons).where(eq(persons.id, id))));

  const auditRows = (co: string) =>
    ownerTx(co, (tx) => tx.select().from(auditLog).where(and(eq(auditLog.copropertyId, co), eq(auditLog.action, "person.anonymize"))));

  const loginState = async (userId: string, copropertyIds: string[]) => ({
    user: await db.select().from(user).where(eq(user.id, userId)),
    memberships: await Promise.all(
      copropertyIds.map((co) => ownerTx(co, (tx) => tx.select().from(memberships).where(eq(memberships.userId, userId)))),
    ),
  });

  test("T-12 200: clears the record, writes one audit row with the actor, keeps the history and the login", async () => {
    const f = await formerResident();
    const otherCo = await newCoproperty();
    await ownerTx(otherCo, (tx) =>
      tx.insert(memberships).values({ userId: f.userId, copropertyId: otherCo, managementCompanyId: mcId, roles: ["copropietario"] }),
    );
    const neighbour = await newPerson(f.co, null);
    const before = await personRow(f.co, f.personId);
    const neighbourBefore = await personRow(f.co, neighbour);
    const loginBefore = await loginState(f.userId, [f.co, otherCo]);
    expect(before.userId).toBe(f.userId);

    const res = await anonymize(f.co, f.personId);
    expect(res.status).toBe(200);
    const cleared = {
      id: f.personId,
      fullName: "Persona anonimizada",
      documentNumber: `ANON-${f.personId}`,
      email: null,
      phone: null,
      userId: null,
    };
    expect(((await res.json()) as { person: unknown }).person).toMatchObject(cleared);
    expect(await personRow(f.co, f.personId)).toEqual({ ...before, ...cleared });

    const audit = await auditRows(f.co);
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ actorType: "user", actorId: adminId, entityRef: `person:${f.personId}` });
    for (const value of [before.fullName, before.documentNumber, String(before.email), String(before.phone)]) {
      expect(JSON.stringify(audit)).not.toContain(value);
    }

    expect(await loginState(f.userId, [f.co, otherCo])).toEqual(loginBefore);
    expect(await personRow(f.co, neighbour)).toEqual(neighbourBefore);
    const links = await ownerTx(f.co, (tx) => tx.select().from(unitMemberships).where(eq(unitMemberships.personId, f.personId)));
    expect(links).toHaveLength(1);
  });

  test("T-12 repeating the call answers 200 and writes nothing, not even audit", async () => {
    const f = await formerResident();
    expect((await anonymize(f.co, f.personId)).status).toBe(200);
    const after = await personRow(f.co, f.personId);
    expect((await anonymize(f.co, f.personId)).status).toBe(200);
    expect(await personRow(f.co, f.personId)).toEqual(after);
    expect(await auditRows(f.co)).toHaveLength(1);
  });

  // ---- refusals: one case per reason code ----

  const charge = (f: Fixture, over: Partial<typeof billingCharges.$inferInsert> = {}) => ({
    copropertyId: f.co,
    countryCode: "CO",
    unitId: f.unitId,
    period: "2026-06-01",
    concept: "Administración",
    amountMinor: 100_000n,
    fundKind: "operativo",
    dueDate: "2026-06-10",
    createdBy: "test",
    createdAt: BEFORE_LEAVING,
    ...over,
  });

  const settle = async (tx: DbTx, f: Fixture, unappliedMinor: bigint) => {
    const intent = only(await tx
      .insert(paymentIntents)
      .values({ copropertyId: f.co, reference: crypto.randomUUID(), amountMinor: 100_000n, status: "approved", unitId: f.unitId, createdByUserId: f.userId, createdAt: BEFORE_LEAVING })
      .returning());
    const settlement = only(await tx
      .insert(paymentSettlements)
      .values({ copropertyId: f.co, paymentIntentId: intent.id, wompiTransactionId: crypto.randomUUID(), amountMinor: 100_000n, unappliedMinor })
      .returning());
    return settlement.id;
  };

  const caseRow = (f: Fixture, over: Partial<typeof convivenciaCase.$inferInsert>) => ({
    id: crypto.randomUUID(),
    copropertyId: f.co,
    countryCode: "CO",
    affectedUnitId: f.unitId,
    origin: "manual",
    typeCode: "RUIDO",
    descargosBusinessDays: 5,
    appealBusinessDays: 5,
    openedAt: BEFORE_LEAVING,
    status: "reported",
    version: 1,
    ...over,
  });

  const pqrsRow = (f: Fixture, over: Partial<typeof pqrs.$inferInsert>) => ({
    copropertyId: f.co,
    radicadoNumber: 1,
    subject: "Humedad",
    typeCode: "peticion",
    routedTo: "M5",
    status: "in_progress",
    receivedAt: BEFORE_LEAVING,
    responseDaysBusiness: 15,
    ...over,
  });

  const ticketRow = (f: Fixture, over: Partial<typeof sacTicket.$inferInsert>) => ({
    id: `sac-${crypto.randomUUID()}`,
    copropertyId: f.co,
    tier: "L2",
    subject: "Ayuda",
    status: "nuevo",
    ...over,
  });

  const booking = async (tx: DbTx, f: Fixture, over: Partial<typeof reservation.$inferInsert>) => {
    await tx.insert(commonArea).values({ id: "salon", copropertyId: f.co, name: "Salón", maxOccupancy: 20, approvalMode: "auto" });
    await tx.insert(reservation).values({ copropertyId: f.co, areaId: "salon", unitId: f.unitId, startsAt: inDays(2), endsAt: inDays(2.1), guestCount: 2, status: "confirmed", ...over });
  };

  const move = (f: Fixture, over: Partial<typeof moveRequest.$inferInsert>) => ({
    copropertyId: f.co,
    countryCode: "CO",
    unitId: f.unitId,
    direction: "out",
    status: "approved",
    windowStart: BEFORE_LEAVING,
    windowEnd: new Date(BEFORE_LEAVING.getTime() + 3_600_000),
    companyName: "Trasteos",
    requestedBy: f.userId,
    createdAt: BEFORE_LEAVING,
    ...over,
  });

  const visit = (f: Fixture, over: Partial<typeof visits.$inferInsert>) => ({
    copropertyId: f.co,
    countryCode: "CO",
    unitId: f.unitId,
    hostUserId: f.userId,
    visitorName: "Visita",
    kind: "pre_registered",
    status: "planned",
    validFrom: inDays(-1),
    validTo: inDays(1),
    createdAt: BEFORE_LEAVING,
    ...over,
  });

  const package_ = (f: Fixture, over: Partial<typeof parcel.$inferInsert>) => ({
    id: `pkg-${crypto.randomUUID()}`,
    copropertyId: f.co,
    recipientUnit: f.unitCode,
    receivedAt: BEFORE_LEAVING,
    unitId: f.unitId,
    ...over,
  });

  type Case = { code: string; name: string; login?: false; arrange: (tx: DbTx, f: Fixture) => Promise<unknown> };
  const LINK: Case[] = [
    {
      code: "unit_link_active",
      name: "still linked to another unit",
      arrange: async (tx, f) => {
        const unitId = crypto.randomUUID();
        await tx.insert(units).values({ id: unitId, copropertyId: f.co, countryCode: "CO", unitCode: "T-102", unitType: "apartamento", kindCode: "apartamento" });
        await tx.insert(unitMemberships).values({ unitId, personId: f.personId, copropertyId: f.co, role: "copropietario", validFrom: "2025-01-01" });
      },
    },
    {
      code: "unit_link_active",
      name: "link ends in the future",
      arrange: (tx, f) => tx.update(unitMemberships).set({ validTo: inDays(10).toISOString().slice(0, 10) }).where(eq(unitMemberships.personId, f.personId)),
    },
    { code: "unit_history_missing", name: "no unit was ever linked", arrange: (tx, f) => tx.delete(unitMemberships).where(eq(unitMemberships.personId, f.personId)) },
    { code: "operational_role_active", name: "login has a council role", arrange: (tx, f) => tx.update(memberships).set({ roles: ["residente", "consejero"] }).where(eq(memberships.userId, f.userId)) },
    { code: "staff_active", name: "active staff member", arrange: (tx, f) => tx.insert(staffMembers).values({ copropertyId: f.co, countryCode: "CO", fullName: "Personal", userId: f.userId }) },
    {
      code: "invitation_pending",
      name: "pending invitation to the same e-mail",
      arrange: (tx, f) =>
        tx.insert(membershipInvitations).values({ copropertyId: f.co, managementCompanyId: mcId, email: `${f.personId}@example.com`, roles: ["residente"], tokenHash: crypto.randomUUID(), expiresAt: inDays(2), createdBy: adminId }),
    },
  ];
  const PENDENCY: Case[] = [
    { code: "charge_outstanding", name: "open charge", arrange: (tx, f) => tx.insert(billingCharges).values(charge(f)) },
    {
      code: "charge_outstanding",
      name: "charge issued later for a month the person lived there",
      arrange: (tx, f) => tx.insert(billingCharges).values(charge(f, { createdAt: AFTER_LEAVING, dueDate: "2026-09-30" })),
    },
    {
      code: "charge_outstanding",
      name: "settled charge whose payment was reversed",
      arrange: async (tx, f) => {
        const c = only(await tx.insert(billingCharges).values(charge(f, { status: "settled" })).returning());
        const part = { copropertyId: f.co, chargeId: c.id, fundKind: "operativo", capitalAmountMinor: 100_000n, amountMinor: 100_000n, createdBy: "test" };
        const paid = only(await tx.insert(paymentAllocations).values({ ...part, settlementId: await settle(tx, f, 0n) }).returning());
        await tx.insert(paymentAllocations).values({ ...part, settlementId: await settle(tx, f, 0n), kind: "reversal", reversalOf: paid.id, reason: "contracargo" });
      },
    },
    { code: "payment_pending", name: "payment in process", arrange: (tx, f) => tx.insert(paymentIntents).values({ copropertyId: f.co, reference: crypto.randomUUID(), amountMinor: 1n, unitId: f.unitId, createdByUserId: adminId, createdAt: BEFORE_LEAVING }) },
    { code: "credit_balance", name: "credit not applied", arrange: (tx, f) => settle(tx, f, 5_000n) },
    { code: "coexistence_case_open", name: "open case", arrange: (tx, f) => tx.insert(convivenciaCase).values(caseRow(f, { openedAt: AFTER_LEAVING })) },
    {
      code: "fine_unverified",
      name: "closed case with a fine",
      arrange: async (tx, f) => {
        const row = caseRow(f, { status: "closed", outcome: "sanctioned" });
        await tx.insert(convivenciaCase).values(row);
        await tx.insert(convivenciaHearing).values({
          caseId: row.id, copropertyId: f.co, noticeDeliveredAt: new Date("2026-06-01T15:00:00Z"), noticeFacts: "Ruido", noticeNorm: "Reglamento",
          descargosDeadline: new Date("2026-06-05T15:00:00Z"), committeeActId: "comite-1", committeeRecordedAt: new Date("2026-06-06T15:00:00Z"), committeeRecommendation: "multa",
        });
        await tx.insert(convivenciaSanction).values({
          caseId: row.id, copropertyId: f.co, kind: "multa", motivation: "Ruido", noticeDeliveredAt: BEFORE_LEAVING, decidedAt: BEFORE_LEAVING,
          appealDeadline: BEFORE_LEAVING, asambleaActaId: "acta-1", amountMinor: 10n, monthlyDuesMinor: 10n, fineCapMonthlyDues: 1,
        });
      },
    },
    { code: "pqrs_open", name: "open PQRS of the unit", arrange: (tx, f) => tx.insert(pqrs).values(pqrsRow(f, { unitId: f.unitId, requesterUserId: adminId })) },
    { code: "pqrs_open", name: "open PQRS of the login after leaving", arrange: (tx, f) => tx.insert(pqrs).values(pqrsRow(f, { requesterUserId: f.userId, receivedAt: AFTER_LEAVING })) },
    { code: "pqrs_open", name: "PQRS with no unit and no requester (fail closed)", arrange: (tx, f) => tx.insert(pqrs).values(pqrsRow(f, {})) },
    { code: "support_ticket_open", name: "resolved ticket, which can reopen", arrange: (tx, f) => tx.insert(sacTicket).values(ticketRow(f, { requesterUserId: f.userId, status: "resuelto" })) },
    {
      code: "support_ticket_open",
      name: "person without login, ticket of a resident login linked to nobody (fail closed)",
      login: false,
      arrange: (tx, f) => tx.insert(sacTicket).values(ticketRow(f, { requesterUserId: f.userId })),
    },
    { code: "reservation_active", name: "future reservation", arrange: (tx, f) => booking(tx, f, { bookedByUserId: f.userId }) },
    { code: "reservation_active", name: "future reservation booked by the administration", arrange: (tx, f) => booking(tx, f, { bookedByUserId: adminId }) },
    { code: "move_open", name: "approved move", arrange: (tx, f) => tx.insert(moveRequest).values(move(f, {})) },
    { code: "visit_open", name: "authorized visit", arrange: (tx, f) => tx.insert(visits).values(visit(f, {})) },
    { code: "visit_open", name: "visitor still inside after the window", arrange: (tx, f) => tx.insert(visits).values(visit(f, { status: "checked_in", validFrom: inDays(-3), validTo: inDays(-2), checkedInAt: inDays(-3) })) },
    { code: "parcel_undelivered", name: "parcel at the desk", arrange: (tx, f) => tx.insert(parcel).values(package_(f, {})) },
    { code: "parcel_undelivered", name: "parcel with an unknown unit label (fail closed)", arrange: (tx, f) => tx.insert(parcel).values(package_(f, { unitId: null, recipientUnit: "apto ilegible" })) },
    { code: "asset_custody", name: "responsible for an asset", arrange: (tx, f) => tx.insert(assets).values({ copropertyId: f.co, countryCode: "CO", assetCode: "BOMBA-01", name: "Bomba", category: "pumping", locationZone: "Sótano", responsibleStaffId: f.personId, createdBy: adminId }) },
    {
      code: "signature_pending",
      name: "pending signature",
      arrange: async (tx, f) => {
        const e = only(await tx.insert(signEnvelope).values({ copropertyId: f.co, documentSha256: "a".repeat(64), status: "sent", expiresAt: inDays(3), createdBy: adminId }).returning());
        await tx.insert(signSigner).values({ copropertyId: f.co, envelopeId: e.id, personId: f.userId, orderIndex: 1 });
      },
    },
    { code: "approval_pending", name: "pending approval request", arrange: (tx, f) => tx.insert(approvalRequest).values({ id: crypto.randomUUID(), copropertyId: f.co, ownerPersonId: f.personId, subjectType: "expense", subjectId: "x" }) },
    { code: "task_open", name: "assigned task", arrange: (tx, f) => tx.insert(workTask).values({ id: crypto.randomUUID(), copropertyId: f.co, title: "Revisar", status: "blocked", priority: "routine", sourceType: "manual", assigneeUserId: f.userId }) },
  ];

  const refusals = [
    ...LINK.map((c) => ({ ...c, kind: "link", error: "person_link_active" })),
    ...PENDENCY.map((c) => ({ ...c, kind: "pendency", error: "person_has_pendencies" })),
  ];
  for (const c of refusals) {
    test(`T-12 409 ${c.code}: ${c.name}; nothing changes`, async () => {
      const f = await formerResident({ login: c.login });
      await ownerTx(f.co, async (tx) => {
        await c.arrange(tx, f);
      });
      const before = await personRow(f.co, f.personId);
      const res = await anonymize(f.co, f.personId);
      expect(res.status).toBe(409);
      const body = (await res.json()) as { error: string; message: string; reasons: { code: string; kind: string; message: string; count: number }[] };
      expect(body.error).toBe(c.error);
      expect(body.reasons).toEqual([{ code: c.code, kind: c.kind, message: expect.any(String), count: 1 }]);
      expect(await personRow(f.co, f.personId)).toEqual(before);
      expect(await auditRows(f.co)).toEqual([]);
    });
  }

  test("T-12 409 lists every reason, and the link error wins", async () => {
    const f = await formerResident();
    await ownerTx(f.co, async (tx) => {
      await tx.insert(billingCharges).values([charge(f), charge(f, { concept: "Parqueadero" })]);
      await tx.update(memberships).set({ roles: ["staff"] }).where(eq(memberships.userId, f.userId));
    });
    const res = await anonymize(f.co, f.personId);
    expect(res.status).toBe(409);
    const body = (await res.json()) as { error: string; reasons: { code: string; count: number }[] };
    expect(body.error).toBe("person_link_active");
    expect(body.reasons.map((r) => [r.code, r.count])).toEqual([["operational_role_active", 1], ["charge_outstanding", 2]]);
  });

  test("T-12 200: finished items and items that are provably someone else's do not block", async () => {
    const f = await formerResident();
    const otherUser = await newUser("Nuevo Ocupante");
    const otherPerson = await newPerson(f.co, otherUser);
    const otherUnit = await newUnit(f.co, "T-999");
    await ownerTx(f.co, async (tx) => {
      await tx.insert(unitMemberships).values({ unitId: f.unitId, personId: otherPerson, copropertyId: f.co, role: "residente", validFrom: "2026-07-15" });
      // The next occupant, after LEFT_ON.
      await tx.insert(billingCharges).values(charge(f, { period: "2026-09-01", createdAt: AFTER_LEAVING }));
      await tx.insert(pqrs).values([
        pqrsRow(f, { unitId: f.unitId, requesterUserId: otherUser, receivedAt: AFTER_LEAVING }),
        pqrsRow(f, { radicadoNumber: 2, status: "closed", requesterUserId: f.userId }),
      ]);
      await tx.insert(sacTicket).values([ticketRow(f, { requesterUserId: otherUser }), ticketRow(f, { requesterUserId: f.userId, status: "cerrado" })]);
      await booking(tx, f, { bookedByUserId: otherUser });
      await tx.insert(parcel).values([package_(f, { receivedAt: AFTER_LEAVING }), package_(f, { unitId: null, recipientUnit: "T-999" })]);
      // Another unit, and finished items of this person.
      await tx.insert(billingCharges).values([charge(f, { unitId: otherUnit }), charge(f, { status: "void" })]);
      await tx.insert(moveRequest).values(move(f, { status: "cancelled" }));
      await tx.insert(visits).values(visit(f, { validFrom: inDays(-3), validTo: inDays(-2) }));
    });
    const res = await anonymize(f.co, f.personId);
    expect(await res.json()).toMatchObject({ person: { fullName: "Persona anonimizada" } });
    expect(res.status).toBe(200);
  });

  // ---- race ----

  /** Bounded wait until the anonymization is blocked on the coproperty row. Only FOR UPDATE matches, never NO KEY UPDATE. */
  async function untilAnonymizeBlocked(): Promise<void> {
    for (let attempt = 0; attempt < 10_000; attempt++) {
      const blocked = await db.execute(
        sql`select pid from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'
              and query like '%"coproperties"%' and query like '% for update%'`,
      );
      if (blocked.length > 0) return;
    }
    throw new Error("the anonymization never blocked on the coproperty row");
  }

  for (const [name, code, insert] of [
    ["charge", "charge_outstanding", (tx: DbTx, f: Fixture) => tx.insert(billingCharges).values(charge(f))],
    ["support ticket (no unit)", "support_ticket_open", (tx: DbTx, f: Fixture) => tx.insert(sacTicket).values(ticketRow(f, { requesterUserId: f.userId }))],
  ] as const) {
    test(`T-12 race: a ${name} inserted but not committed makes the call wait and then refuse`, async () => {
      const f = await formerResident();
      const inserted = Promise.withResolvers<void>();
      const gate = Promise.withResolvers<void>();
      const writer = ownerTx(f.co, async (tx) => {
        await insert(tx, f);
        inserted.resolve();
        await gate.promise;
      });
      await inserted.promise;
      const call = anonymize(f.co, f.personId);
      try {
        await untilAnonymizeBlocked();
      } finally {
        gate.resolve();
      }
      await writer;
      const res = await call;
      expect(res.status).toBe(409);
      expect(((await res.json()) as { reasons: { code: string }[] }).reasons.map((r) => r.code)).toEqual([code]);
      expect((await personRow(f.co, f.personId)).fullName).toBe("Persona Prueba Uno");
    });
  }

  // ---- tenant isolation ----

  test("T-12 cross-tenant: the person of coproperty B is 404 from A and stays unchanged", async () => {
    const a = await newCoproperty();
    const b = await formerResident();
    const before = await personRow(b.co, b.personId);
    const res = await anonymize(a, b.personId);
    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: string }).error).toBe("person_not_found");
    expect(await personRow(b.co, b.personId)).toEqual(before);
    expect(await auditRows(a)).toEqual([]);
  });

  // The service filters by copropertyId and RLS filters by app.coproperty_id. This case turns RLS off on person (owner
  // DDL, re-enabled in finally) and proves the application filter by itself. Removing the filter makes it fail.
  test("T-12 app filter: with RLS off on person, coproperty A still cannot anonymize a person of B", async () => {
    const a = await newCoproperty();
    const b = await formerResident();
    const before = await personRow(b.co, b.personId);
    let result: Awaited<ReturnType<typeof anonymizePerson>> = null;
    await db.execute(sql`ALTER TABLE "person" DISABLE ROW LEVEL SECURITY`);
    try {
      result = await anonymizePerson({ userId: adminId, copropertyId: a, managementCompanyId: mcId }, b.personId);
    } finally {
      await db.execute(sql`ALTER TABLE "person" ENABLE ROW LEVEL SECURITY`);
    }
    expect(result).toBeNull();
    expect(await personRow(b.co, b.personId)).toEqual(before);
    const [rls] = await db.execute(sql`select relrowsecurity, relforcerowsecurity from pg_class where relname = 'person'`);
    expect(rls).toEqual({ relrowsecurity: true, relforcerowsecurity: true });
  });
});
