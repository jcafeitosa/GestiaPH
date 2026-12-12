// M69 agenda against Postgres: RLS per coproperty, owners-only visibility, RSVP ownership and locking.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { Role } from "../../auth/roles.ts";
import { intranetEvent, intranetEventRsvp } from "../../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "../../tenant/dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { createEvent, EventInvalidTimesError, EventLockedError, listEventsForReader, updateEvent, upsertRsvp } from "./events-service.ts";
import type { EventInput } from "./events-validate.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const ctxFor = (copropertyId: string, roles: TenantContext["roles"] = [Role.ADMIN_PH], userId = DEV_USER_ALPHA): TenantContext => ({
  userId,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles,
});
const ctxA = ctxFor(DEV_COPROPERTY_A);
const ctxB = ctxFor(DEV_COPROPERTY_B);
const residentA = ctxFor(DEV_COPROPERTY_A, [Role.RESIDENTE], "resident-user-1");
const future = (h: number) => new Date(Date.now() + h * 3600_000);
const base = (startH: number, extra: Partial<EventInput> = {}): EventInput => ({
  title: `Evento ${startH}`,
  description: "",
  location: null,
  audience: "all",
  startsAt: future(startH),
  endsAt: future(startH + 1),
  ...extra,
});

async function wipe() {
  for (const c of [DEV_COPROPERTY_A, DEV_COPROPERTY_B]) {
    await ownerTx(c, async (tx) => {
      await tx.delete(intranetEventRsvp);
      await tx.delete(intranetEvent);
    });
  }
}

describe.skipIf(!DB_TESTS)("M69 agenda (Postgres, RLS)", () => {
  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCoproperties([
      { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
      { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
    ]);
  });
  beforeEach(wipe);
  afterAll(wipe);

  test("an event in A is on A's agenda and invisible to B", async () => {
    await createEvent(ctxA, base(5));
    expect((await listEventsForReader(ctxA, { limit: 20, includeOwnersOnly: false })).items.map((e) => e.title)).toEqual(["Evento 5"]);
    expect((await listEventsForReader(ctxB, { limit: 20, includeOwnersOnly: false })).items).toEqual([]);
  });

  test("owners-only events are hidden from residents", async () => {
    await createEvent(ctxA, base(5, { audience: "owners", title: "Solo propietarios" }));
    await createEvent(ctxA, base(6));
    expect((await listEventsForReader(residentA, { limit: 20, includeOwnersOnly: false })).items.map((e) => e.title)).toEqual(["Evento 6"]);
    expect((await listEventsForReader(ctxA, { limit: 20, includeOwnersOnly: true })).items).toHaveLength(2);
  });

  test("the agenda is chronological and the keyset cursor walks every event once", async () => {
    for (const h of [3, 4, 5, 6, 7]) await createEvent(ctxA, base(h));
    const seen: string[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < 5; page++) {
      const res = await listEventsForReader(ctxA, { limit: 2, includeOwnersOnly: true, cursor });
      seen.push(...res.items.map((e) => e.title));
      if (!res.next_cursor) break;
      cursor = res.next_cursor;
    }
    expect(seen).toEqual(["Evento 3", "Evento 4", "Evento 5", "Evento 6", "Evento 7"]);
  });

  test("RSVP is one row per user and changing it updates that row", async () => {
    const ev = await createEvent(ctxA, base(5));
    await upsertRsvp(residentA, ev.id, "going", false);
    await upsertRsvp(residentA, ev.id, "not_going", false);
    const rows = await ownerTx(DEV_COPROPERTY_A, (tx) => tx.select().from(intranetEventRsvp));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.response).toBe("not_going");
    expect((await listEventsForReader(residentA, { limit: 20, includeOwnersOnly: false })).items[0]?.my_rsvp).toBe("not_going");
  });

  test("an owners-only event returns null to a resident RSVP, and a cancelled event refuses RSVP", async () => {
    const hidden = await createEvent(ctxA, base(5, { audience: "owners" }));
    expect(await upsertRsvp(residentA, hidden.id, "going", false)).toBeNull();
    const ev = await createEvent(ctxA, base(6));
    await updateEvent(ctxA, ev.id, { status: "cancelled" });
    await expect(upsertRsvp(residentA, ev.id, "going", true)).rejects.toBeInstanceOf(EventLockedError);
  });

  test("an edit that moves the times into the past is refused as invalid times", async () => {
    const ev = await createEvent(ctxA, base(5));
    await expect(updateEvent(ctxA, ev.id, { startsAt: new Date(Date.now() - 3600_000) })).rejects.toBeInstanceOf(EventInvalidTimesError);
  });

  test("an event cannot be edited after it has started", async () => {
    const ev = await createEvent(ctxA, base(2));
    const later = new Date(Date.now() + 3 * 3600_000);
    await expect(updateEvent(ctxA, ev.id, { title: "Cambio" }, later)).rejects.toBeInstanceOf(EventLockedError);
  });

  test("an admin of B cannot edit A's event", async () => {
    const ev = await createEvent(ctxA, base(5));
    expect(await updateEvent(ctxB, ev.id, { title: "Hackeo" })).toBeNull();
    const still = await ownerTx(DEV_COPROPERTY_A, (tx) => tx.select().from(intranetEvent));
    expect(still[0]?.title).toBe("Evento 5");
  });
});
