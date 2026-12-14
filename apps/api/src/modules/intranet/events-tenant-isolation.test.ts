// M69 agenda against Postgres: RLS per coproperty, owners-only visibility, RSVP ownership and locking.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import { intranetEvent, intranetEventRsvp } from "../../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA, DEV_USER_ZETA } from "../../tenant/dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { encodeCursor } from "./cursor.ts";
import {
  createEvent,
  EventInvalidTimesError,
  EventLockedError,
  InvalidCursorError,
  listEventsForReader,
  updateEvent,
  upsertRsvp,
} from "./events-service.ts";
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
const residentB = ctxFor(DEV_COPROPERTY_A, [Role.RESIDENTE], "resident-user-2");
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

  test("#661: ICS of an owners-only event is 404 for a resident", async () => {
    const ownersOnly = await createEvent(ctxA, base(5, { audience: "owners", title: "Solo propietarios" }));
    const app = createApp();
    const icsAs = (user: string) =>
      app.handle(
        new Request(`http://localhost/v1/intranet/events/${ownersOnly.id}/ics`, {
          method: "GET",
          headers: { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": user },
        }),
      );
    // DEV_USER_ZETA is the dev-store residente of A; DEV_USER_ALPHA is admin_ph of A.
    expect((await icsAs(DEV_USER_ZETA)).status).toBe(404);
    const asAdmin = await icsAs(DEV_USER_ALPHA);
    expect(asAdmin.status).toBe(200);
    expect(await asAdmin.text()).toContain("SUMMARY:Solo propietarios");
  });

  test("#662: one user's RSVP change does not alter another user's row", async () => {
    const ev = await createEvent(ctxA, base(5));
    await upsertRsvp(residentA, ev.id, "going", false);
    await upsertRsvp(residentB, ev.id, "going", false);
    await upsertRsvp(residentA, ev.id, "not_going", false);
    const rows = await ownerTx(DEV_COPROPERTY_A, (tx) => tx.select().from(intranetEventRsvp));
    const byUser = new Map(rows.map((r) => [r.userId, r.response]));
    expect(rows).toHaveLength(2);
    expect(byUser.get("resident-user-1")).toBe("not_going");
    expect(byUser.get("resident-user-2")).toBe("going");
  });

  test("#664: the composite (event_id, coproperty_id) FK rejects an RSVP pointing at another coproperty's event", async () => {
    const ev = await createEvent(ctxA, base(5));
    // Drizzle wraps the driver error: its message is only "Failed query: ...". The real cause is the
    // PostgresError in `cause`, so assert the SQLSTATE and the named constraint there, not the wrapper text.
    const err = await ownerTx(DEV_COPROPERTY_B, (tx) =>
      tx.insert(intranetEventRsvp).values({ copropertyId: DEV_COPROPERTY_B, eventId: ev.id, userId: "resident-user-1", response: "going" }),
    ).then(
      () => null,
      (e: unknown) => e,
    );
    const cause = (err as { cause?: { errno?: string; constraint?: string } } | null)?.cause;
    expect(cause?.errno).toBe("23503"); // foreign_key_violation
    expect(cause?.constraint).toBe("intranet_event_rsvp_event_coproperty_fk");
    const inB = await ownerTx(DEV_COPROPERTY_B, (tx) => tx.select().from(intranetEventRsvp));
    expect(inB).toEqual([]);
  });

  test("#663: an invalid cursor (malformed, impossible date, bad id) is refused as InvalidCursorError", async () => {
    const someId = crypto.randomUUID();
    const iso = future(5).toISOString();
    for (const cursor of [
      "not-a-cursor!!!",
      encodeCursor([1, 2, 3]),
      encodeCursor(["2027-02-31T10:00:00.000Z", someId]),
      encodeCursor(["2027-13-15T10:00:00.000Z", someId]),
      encodeCursor(["2027-01-15T24:00:00.000Z", someId]),
      encodeCursor([iso, "not-a-uuid"]),
      encodeCursor([42, someId]),
    ]) {
      await expect(listEventsForReader(ctxA, { limit: 20, includeOwnersOnly: true, cursor })).rejects.toBeInstanceOf(InvalidCursorError);
    }
  });

  test("#663: two events with the same starts_at are tie-broken by id, with no loss or repeat across pages", async () => {
    const startsAt = future(5);
    const endsAt = future(6);
    const a = await createEvent(ctxA, base(5, { title: "Empate A", startsAt, endsAt }));
    const b = await createEvent(ctxA, base(5, { title: "Empate B", startsAt, endsAt }));
    const expected = [a.id, b.id].sort() as [string, string];
    const whole = await listEventsForReader(ctxA, { limit: 20, includeOwnersOnly: true });
    expect(whole.items.map((e) => e.id)).toEqual(expected);
    const page1 = await listEventsForReader(ctxA, { limit: 1, includeOwnersOnly: true });
    expect(page1.items.map((e) => e.id)).toEqual([expected[0]]);
    expect(page1.next_cursor).not.toBeNull();
    const page2 = await listEventsForReader(ctxA, { limit: 1, includeOwnersOnly: true, cursor: page1.next_cursor ?? undefined });
    expect(page2.items.map((e) => e.id)).toEqual([expected[1] as string]);
    expect(page2.next_cursor).toBeNull();
  });

  test("#663: next_cursor is null when the total is an exact multiple of the limit", async () => {
    for (const h of [3, 4, 5, 6]) await createEvent(ctxA, base(h));
    const page1 = await listEventsForReader(ctxA, { limit: 2, includeOwnersOnly: true });
    expect(page1.items).toHaveLength(2);
    expect(page1.next_cursor).not.toBeNull();
    const page2 = await listEventsForReader(ctxA, { limit: 2, includeOwnersOnly: true, cursor: page1.next_cursor ?? undefined });
    expect(page2.items.map((e) => e.title)).toEqual(["Evento 5", "Evento 6"]);
    expect(page2.next_cursor).toBeNull();
    // A single page whose size equals the limit also has no next page.
    const only = await listEventsForReader(ctxA, { limit: 4, includeOwnersOnly: true });
    expect(only.items).toHaveLength(4);
    expect(only.next_cursor).toBeNull();
  });
});
