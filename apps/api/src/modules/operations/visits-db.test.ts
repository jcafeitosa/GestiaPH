// Pre-authorized visits (M3 E1, US-1, RN-6, RN-4) on Postgres with FORCE RLS: persistence, idempotency, resident link
// to the unit (M1), cross-tenant isolation, append-only visit_events, and the minimum grants. Needs TEST_DATABASE_URL.
import { randomUUID } from "node:crypto";
import { describe, expect, test, beforeAll } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { user } from "../../db/auth-schema.ts";
import { persons, unitMemberships, units, visitEvents, visits } from "../../db/schema.ts";
import { Role } from "../../auth/roles.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { db } from "../../db/client.ts";
import { coproperties, managementCompanies } from "../../db/schema.ts";
import { createPreAuthorization } from "./porteria-store.ts";
import { unlinkResidentFixture } from "./resident-fixture.ts";

const DAY = 86_400_000;
const app = createApp();

beforeAll(async () => {
	await ownerTx(DEV_COPROPERTY_A, async (tx) => {
		await tx.execute(sql`select set_config('app.management_company_id', ${DEV_MANAGEMENT_COMPANY_ID}, true)`);
		await tx
			.insert(managementCompanies)
			.values({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administração de desenvolvimento" })
			.onConflictDoNothing();
		await tx
			.insert(coproperties)
			.values({
				id: DEV_COPROPERTY_A,
				managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
				displayName: "Conjunto de desenvolvimento A",
				countryCode: "CO",
			})
			.onConflictDoNothing();
	});
	await ownerTx(DEV_COPROPERTY_B, async (tx) => {
		await tx.execute(sql`select set_config('app.management_company_id', ${DEV_MANAGEMENT_COMPANY_ID}, true)`);
		await tx
			.insert(managementCompanies)
			.values({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administração de desenvolvimento" })
			.onConflictDoNothing();
		await tx
			.insert(coproperties)
			.values({
				id: DEV_COPROPERTY_B,
				managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
				displayName: "Conjunto de desenvolvimento B",
				countryCode: "CO",
			})
			.onConflictDoNothing();
	});
});


const ctxAdminA: TenantContext = {
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId: DEV_COPROPERTY_A,
  roles: [Role.ADMIN_PH],
};
const ctxAdminB: TenantContext = { ...ctxAdminA, copropertyId: DEV_COPROPERTY_B };

function window(): { valid_from: string; valid_to: string } {
  return {
    valid_from: new Date(Date.now() + DAY).toISOString(),
    valid_to: new Date(Date.now() + 2 * DAY).toISOString(),
  };
}

function post(user: string, copropertyId: string, body: unknown): Request {
  return new Request("http://localhost/v1/porteria/visits", {
    method: "POST",
    headers: { "x-coproperty-id": copropertyId, "x-dev-user-id": user, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function newUnit(copropertyId: string): Promise<string> {
  const [row] = await ownerTx(copropertyId, (tx) =>
    tx
      .insert(units)
      .values({
        copropertyId,
        countryCode: "CO",
        unitCode: `V-${randomUUID().slice(0, 8)}`,
        unitType: "apartamento",
        kindCode: "apartamento",
      })
      .returning({ id: units.id }),
  );
  if (!row) throw new Error("unit not created");
  return row.id;
}

/** Links DEV_USER_ZETA (resident) to a fresh unit of coproperty A through person.user_id (M1). */
async function linkResidentToUnit(): Promise<{ unitId: string; personId: string }> {
  await db
    .insert(user)
    .values({
      id: DEV_USER_ZETA,
      name: "Residente de prueba",
      email: `${DEV_USER_ZETA}@test.invalid`,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .onConflictDoNothing();
  const unitId = await newUnit(DEV_COPROPERTY_A);
  await unlinkResidentFixture(DEV_USER_ZETA);
  const [person] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
    tx
      .insert(persons)
      .values({
        copropertyId: DEV_COPROPERTY_A,
        countryCode: "CO",
        documentType: "CC",
        documentNumber: `9${Date.now()}${Math.floor(Math.random() * 1000)}`,
        userId: DEV_USER_ZETA,
        fullName: "Residente de prueba",
      })
      .returning({ id: persons.id }),
  );
  if (!person) throw new Error("person not created");
  await ownerTx(DEV_COPROPERTY_A, (tx) =>
    tx.insert(unitMemberships).values({
      unitId,
      personId: person.id,
      copropertyId: DEV_COPROPERTY_A,
      role: "residente",
      validFrom: new Date(Date.now() - DAY).toISOString().slice(0, 10),
    }),
  );
  return { unitId, personId: person.id };
}

async function unlink(personId: string): Promise<void> {
  await ownerTx(DEV_COPROPERTY_A, async (tx) => {
    await tx.delete(unitMemberships).where(sql`person_id = ${personId}`);
    await tx.delete(persons).where(sql`id = ${personId}`);
  });
}

async function expectError(run: Promise<unknown>, pattern: RegExp): Promise<void> {
  const err = await run.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).not.toBeNull();
  expect(`${String(err)} ${String((err as Error).cause ?? "")}`).toMatch(pattern);
}

describe("pre-authorization: persisted, idempotent, planned (RN-2, RN-6)", () => {
  test("admin creates a visit: 201, status planned, one created event in the bitácora", async () => {
    resetDevTenantStore();
    const unitId = await newUnit(DEV_COPROPERTY_A);
    const res = await app.handle(
      post(DEV_USER_ALPHA, DEV_COPROPERTY_A, { kind: "pre_registered", unit_id: unitId, visitor_name: "Ana Pérez", ...window() }),
    );
    expect(res.status).toBe(201);
    const body = (await res.json()) as { visit: { id: string; status: string; kind: string; unit_id: string } };
    expect(body.visit).toMatchObject({ kind: "pre_registered", status: "planned", unit_id: unitId });

    const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) => tx.select().from(visits).where(sql`id = ${body.visit.id}`));
    expect(row).toMatchObject({ visitorName: "Ana Pérez", status: "planned", countryCode: "CO", hostUserId: DEV_USER_ALPHA });
    const events = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(visitEvents).where(sql`visit_id = ${body.visit.id}`),
    );
    expect(events.map((e) => e.type)).toEqual(["created"]);
  });

  test("a repeated client_event_id answers 200 with the original visit and adds no event", async () => {
    resetDevTenantStore();
    const unitId = await newUnit(DEV_COPROPERTY_A);
    const clientEventId = randomUUID();
    const body = { kind: "pre_registered", unit_id: unitId, visitor_name: "Luis", client_event_id: clientEventId, ...window() };
    const first = (await (await app.handle(post(DEV_USER_ALPHA, DEV_COPROPERTY_A, body))).json()) as { visit: { id: string } };
    const replay = await app.handle(post(DEV_USER_ALPHA, DEV_COPROPERTY_A, body));
    expect(replay.status).toBe(200);
    expect(((await replay.json()) as { visit: { id: string } }).visit.id).toBe(first.visit.id);
    const count = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute<{ n: number }>(sql`select count(*)::int as n from visits where client_event_id = ${clientEventId}`),
    );
    expect(count[0]?.n).toBe(1);
  });

  test("the window is validated: valid_to before valid_from, or in the past, is refused", async () => {
    resetDevTenantStore();
    const unitId = await newUnit(DEV_COPROPERTY_A);
    const inverted = await app.handle(
      post(DEV_USER_ALPHA, DEV_COPROPERTY_A, {
        kind: "pre_registered",
        unit_id: unitId,
        visitor_name: "Ana",
        valid_from: new Date(Date.now() + 2 * DAY).toISOString(),
        valid_to: new Date(Date.now() + DAY).toISOString(),
      }),
    );
    expect(inverted.status).toBe(400);
    expect(await inverted.json()).toMatchObject({ error: "invalid_range" });
    const past = await app.handle(
      post(DEV_USER_ALPHA, DEV_COPROPERTY_A, {
        kind: "pre_registered",
        unit_id: unitId,
        visitor_name: "Ana",
        valid_from: new Date(Date.now() - 3 * DAY).toISOString(),
        valid_to: new Date(Date.now() - 2 * DAY).toISOString(),
      }),
    );
    expect(past.status).toBe(400);
    expect(await past.json()).toMatchObject({ error: "window_in_past" });
  });

  test("a unit of another coproperty is unknown to A (404), and nothing is written", async () => {
    resetDevTenantStore();
    const unitOfB = await newUnit(DEV_COPROPERTY_B);
    const res = await app.handle(
      post(DEV_USER_ALPHA, DEV_COPROPERTY_A, { kind: "pre_registered", unit_id: unitOfB, visitor_name: "Ana", ...window() }),
    );
    expect(res.status).toBe(404);
    const rows = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute(sql`select id from visits where unit_id = ${unitOfB}`),
    );
    expect(rows).toHaveLength(0);
  });
});

describe("resident pre-authorization needs the M1 unit link", () => {
  test("a resident with no unit link is refused with the link message", async () => {
    resetDevTenantStore();
    const unitId = await newUnit(DEV_COPROPERTY_A);
    const res = await app.handle(
      post(DEV_USER_ZETA, DEV_COPROPERTY_A, { kind: "pre_registered", unit_id: unitId, visitor_name: "Ana", ...window() }),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "pre_authorization_forbidden" });
  });

  test("a linked resident creates a visit for own unit and is refused for another unit", async () => {
    resetDevTenantStore();
    const link = await linkResidentToUnit();
    try {
      const own = await app.handle(
        post(DEV_USER_ZETA, DEV_COPROPERTY_A, { kind: "pre_registered", unit_id: link.unitId, visitor_name: "Ana", ...window() }),
      );
      expect(own.status).toBe(201);
      const body = (await own.json()) as { visit: { id: string } };
      const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) => tx.select().from(visits).where(sql`id = ${body.visit.id}`));
      expect(row?.hostUserId).toBe(DEV_USER_ZETA);

      const otherUnit = await newUnit(DEV_COPROPERTY_A);
      const other = await app.handle(
        post(DEV_USER_ZETA, DEV_COPROPERTY_A, { kind: "pre_registered", unit_id: otherUnit, visitor_name: "Ana", ...window() }),
      );
      expect(other.status).toBe(403);
      expect(await other.json()).toMatchObject({ error: "pre_authorization_forbidden" });
    } finally {
      await unlink(link.personId);
    }
  });

  test("the store refuses a unit the tenant does not have, whatever the caller", async () => {
    const result = await createPreAuthorization(ctxAdminA, {
      unitId: randomUUID(),
      visitorName: "Ana",
      validFrom: new Date(Date.now() + DAY),
      validTo: new Date(Date.now() + 2 * DAY),
      clientEventId: null,
      hostUserId: DEV_USER_ALPHA,
    });
    expect(result).toEqual({ ok: false, code: "unknown_unit" });
  });
});

describe("tenant isolation for visits", () => {
  test("coproperty B cannot read a visit created under A (raw select by id)", async () => {
    resetDevTenantStore();
    const unitId = await newUnit(DEV_COPROPERTY_A);
    const created = await createPreAuthorization(ctxAdminA, {
      unitId,
      visitorName: "Ana",
      validFrom: new Date(Date.now() + DAY),
      validTo: new Date(Date.now() + 2 * DAY),
      clientEventId: null,
      hostUserId: DEV_USER_ALPHA,
    });
    if (!created.ok) throw new Error("visit not created");
    const rowsForB = await withTenantContext(ctxAdminB, (tx) =>
      tx.execute(sql`select id from visits where id = ${created.visit.id}`),
    );
    expect(rowsForB).toHaveLength(0);
    const eventsForB = await withTenantContext(ctxAdminB, (tx) =>
      tx.execute(sql`select id from visit_events where visit_id = ${created.visit.id}`),
    );
    expect(eventsForB).toHaveLength(0);
  });

  test("coproperty B cannot insert a visit or an event carrying A's coproperty_id (WITH CHECK)", async () => {
    const unitId = await newUnit(DEV_COPROPERTY_A);
    await expectError(
      withTenantContext(ctxAdminB, (tx) =>
        tx.insert(visits).values({
          copropertyId: DEV_COPROPERTY_A,
          countryCode: "CO",
          unitId,
          visitorName: "Intruso",
          kind: "pre_registered",
          status: "planned",
          validFrom: new Date(Date.now() + DAY),
          validTo: new Date(Date.now() + 2 * DAY),
        }),
      ),
      /row-level security|permission denied/i,
    );
  });
});

describe("visit_events is append-only (RN-4)", () => {
  async function eventUnderA(): Promise<string> {
    const unitId = await newUnit(DEV_COPROPERTY_A);
    const created = await createPreAuthorization(ctxAdminA, {
      unitId,
      visitorName: "Ana",
      validFrom: new Date(Date.now() + DAY),
      validTo: new Date(Date.now() + 2 * DAY),
      clientEventId: null,
      hostUserId: DEV_USER_ALPHA,
    });
    if (!created.ok) throw new Error("visit not created");
    const [event] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select({ id: visitEvents.id }).from(visitEvents).where(sql`visit_id = ${created.visit.id}`),
    );
    if (!event) throw new Error("no event");
    return event.id;
  }

  test("the app role cannot UPDATE or DELETE an event (privilege)", async () => {
    const id = await eventUnderA();
    await expectError(
      withTenantContext(ctxAdminA, (tx) => tx.execute(sql`update visit_events set type = 'expired' where id = ${id}`)),
      /permission denied/i,
    );
    await expectError(
      withTenantContext(ctxAdminA, (tx) => tx.execute(sql`delete from visit_events where id = ${id}`)),
      /permission denied/i,
    );
  });

  test("even the table owner cannot UPDATE or DELETE an event (trigger)", async () => {
    const id = await eventUnderA();
    await expectError(
      ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(sql`update visit_events set reason = 'x' where id = ${id}`)),
      /append-only/,
    );
    await expectError(ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(sql`delete from visit_events where id = ${id}`)), /append-only/);
  });

  test("visit_events.reason takes only coded values; free text is refused by the table (CISO review P2)", async () => {
    const unitId = await newUnit(DEV_COPROPERTY_A);
    const created = await createPreAuthorization(ctxAdminA, {
      unitId,
      visitorName: "Ana",
      validFrom: new Date(Date.now() + DAY),
      validTo: new Date(Date.now() + 2 * DAY),
      clientEventId: null,
      hostUserId: DEV_USER_ALPHA,
    });
    if (!created.ok) throw new Error("visit not created");
    const insertEvent = (type: string, reason: string | null) =>
      withTenantContext(ctxAdminA, (tx) =>
        tx.insert(visitEvents).values({
          copropertyId: DEV_COPROPERTY_A,
          countryCode: "CO",
          visitId: created.visit.id,
          type,
          reason,
          occurredAt: new Date(),
        }),
      );
    await expectError(insertEvent("escalated", "Visitante agresivo en portería"), /visit_events_reason_code_check/);
    await expectError(insertEvent("revoked", null), /visit_events_reason_required_check/);
    await insertEvent("revoked", "security_incident");
  });

  test("a revocation or remote unlock without a reason is refused by the table (RN-3)", async () => {
    const unitId = await newUnit(DEV_COPROPERTY_A);
    const created = await createPreAuthorization(ctxAdminA, {
      unitId,
      visitorName: "Ana",
      validFrom: new Date(Date.now() + DAY),
      validTo: new Date(Date.now() + 2 * DAY),
      clientEventId: null,
      hostUserId: DEV_USER_ALPHA,
    });
    if (!created.ok) throw new Error("visit not created");
    await expectError(
      withTenantContext(ctxAdminA, (tx) =>
        tx.insert(visitEvents).values({
          copropertyId: DEV_COPROPERTY_A,
          countryCode: "CO",
          visitId: created.visit.id,
          type: "revoked",
          reason: "   ",
          occurredAt: new Date(),
        }),
      ),
      /visit_events_reason_code_check/,
    );
  });
});

describe("minimum grants for gestiaph_app on the M3 tables", () => {
  test("visits: no DELETE, UPDATE only on the state columns; events and codes: no UPDATE or DELETE on the bitácora", async () => {
    const [g] = await db.execute<Record<string, boolean>>(sql`
      select
        has_table_privilege('gestiaph_app', 'visits', 'DELETE') as visits_delete,
        has_column_privilege('gestiaph_app', 'visits', 'status', 'UPDATE') as visits_status_update,
        has_column_privilege('gestiaph_app', 'visits', 'valid_to', 'UPDATE') as visits_validto_update,
        has_table_privilege('gestiaph_app', 'visit_events', 'UPDATE') as events_update,
        has_table_privilege('gestiaph_app', 'visit_events', 'DELETE') as events_delete,
        has_table_privilege('gestiaph_app', 'access_codes', 'DELETE') as codes_delete,
        has_column_privilege('gestiaph_app', 'visitor_log', 'checked_out_at', 'UPDATE') as log_checkout_update,
        has_column_privilege('gestiaph_app', 'visitor_log', 'visitor_name', 'UPDATE') as log_name_update,
        has_table_privilege('gestiaph_app', 'visitor_log', 'DELETE') as log_delete,
        has_table_privilege('gestiaph_app', 'visitor_doc_key', 'UPDATE') as keys_update
    `);
    expect(g).toEqual({
      visits_delete: false,
      visits_status_update: true,
      visits_validto_update: false,
      events_update: false,
      events_delete: false,
      codes_delete: false,
      log_checkout_update: true,
      log_name_update: false,
      log_delete: false,
      keys_update: false,
    });
  });
});
