// M70 Wi-Fi de evento: reserva confirmada -> credencial con ventana, tope de sesiones y revocación al cancelar.
// Necesita TEST_DATABASE_URL.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { randomBytes, randomUUID } from "node:crypto";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import { user, wifiEventCredential, wifiNasDevice } from "../../db/schema.ts";
import type { OutboxEvent } from "../../events/outbox-relay.ts";
import { createApp } from "../../app.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA, DEV_USER_ZETA } from "../../tenant/dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { onReservationCancelled, onReservationConfirmed } from "./event-handlers.ts";
import { listBookerEventCredentials, regenerateEventPassword } from "./event-service.ts";
import { parseEncryptionKey } from "./nas-crypto.ts";
import { createNasDevice, type NasCredentials } from "./nas-service.ts";
import { handleRadiusAuthorize } from "./radius-handlers.ts";
import { radiusCopropertyLimiter, radiusUserLimiter } from "./rate-limit.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const KEY_B64 = randomBytes(32).toString("base64");
const KEY = parseEncryptionKey(KEY_B64)!;

const ctxFor = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.RESIDENTE],
});

const START = new Date(Date.now() + 2 * 3600_000);
const END = new Date(Date.now() + 8 * 3600_000);

function confirmed(reservationId: string, over: Record<string, unknown> = {}, copropertyId = DEV_COPROPERTY_A): OutboxEvent {
  return {
    seq: 1n,
    eventId: randomUUID(),
    copropertyId,
    countryCode: "CO",
    streamId: `reservation:${reservationId}`,
    streamVersion: 1,
    type: "reservation.booking.confirmed.v1",
    payload: {
      reservationId,
      commonAreaId: randomUUID(),
      unitId: randomUUID(),
      bookerUserId: DEV_USER_ALPHA,
      startsAt: START.toISOString(),
      endsAt: END.toISOString(),
      maxOccupancy: 40,
      ...over,
    },
    occurredAt: new Date(),
    correlationId: null,
  };
}

const authReq = (copro: string, nas: NasCredentials, username: string, password: string) =>
  handleRadiusAuthorize(
    new Request(`http://api.test/v1/internal/radius/${copro}/authorize`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-radius-nas": nas.nasIdentifier, authorization: `Bearer ${nas.apiKey}` },
      body: JSON.stringify({ username, password }),
    }),
    copro,
  );

describe.skipIf(!DB_TESTS)("event wifi credentials (Postgres, FORCE RLS)", () => {
  let nasA: NasCredentials;
  let nasB: NasCredentials;

  beforeAll(async () => {
    process.env.RADIUS_NAS_SECRET_KEY = KEY_B64;
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCoproperties([
        { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
        { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
    ]);
    await db
      .insert(user)
      .values({ id: DEV_USER_ALPHA, name: "Residente Dev", email: "wifi-test-alpha@example.test", createdAt: new Date() })
      .onConflictDoNothing();
    await db
      .insert(user)
      .values({ id: DEV_USER_ZETA, name: "Residente Zeta", email: "wifi-test-zeta@example.test", createdAt: new Date() })
      .onConflictDoNothing();
  });

  async function clean() {
    for (const c of [DEV_COPROPERTY_A, DEV_COPROPERTY_B]) {
      await ownerTx(c, async (tx) => {
        await tx.delete(wifiEventCredential);
        await tx.delete(wifiNasDevice);
      });
    }
  }

  beforeEach(async () => {
    process.env.RADIUS_NAS_SECRET_KEY = KEY_B64;
    radiusCopropertyLimiter.reset();
    radiusUserLimiter.reset();
    await clean();
    nasA = await createNasDevice(ctxFor(DEV_COPROPERTY_A), { nasIdentifier: "mk-salon", model: "mikrotik" }, KEY);
    nasB = await createNasDevice(ctxFor(DEV_COPROPERTY_B), { nasIdentifier: "mk-salon", model: "mikrotik" }, KEY);
  });
  afterAll(clean);

  test("a confirmed reservation creates one credential with buffers and the occupancy cap; replays are idempotent", async () => {
    const rid = randomUUID();
    const ev = confirmed(rid);
    await onReservationConfirmed(ev);
    await onReservationConfirmed(ev);
    const list = await listBookerEventCredentials(ctxFor(DEV_COPROPERTY_A), KEY);
    expect(list).toHaveLength(1);
    expect(list[0]!.maxGuests).toBe(40);
    expect(new Date(list[0]!.validFrom).getTime()).toBe(START.getTime() - 30 * 60_000);
    expect(new Date(list[0]!.validUntil).getTime()).toBe(END.getTime() + 30 * 60_000);
    expect(list[0]!.password).toMatch(/^[A-HJ-NP-Z2-9]{10}$/);
  });

  test("an event without a usable occupancy or dates creates nothing and does not throw", async () => {
    await onReservationConfirmed(confirmed(randomUUID(), { maxOccupancy: undefined }));
    await onReservationConfirmed(confirmed(randomUUID(), { startsAt: "nope" }));
    expect(await listBookerEventCredentials(ctxFor(DEV_COPROPERTY_A), KEY)).toHaveLength(0);
  });

  test("RADIUS accepts the event login only inside its window, with Simultaneous-Use = max occupancy", async () => {
    const rid = randomUUID();
    await onReservationConfirmed(confirmed(rid));
    const [cred] = await listBookerEventCredentials(ctxFor(DEV_COPROPERTY_A), KEY);
    // The reservation is in the future (starts in 2 h, buffer 30 min): not valid yet.
    expect((await authReq(DEV_COPROPERTY_A, nasA, cred!.username, cred!.password)).status).toBe(401);
    // A reservation happening now is valid.
    const ridNow = randomUUID();
    await onReservationConfirmed(
      confirmed(ridNow, { startsAt: new Date(Date.now() - 3600_000).toISOString(), endsAt: new Date(Date.now() + 3600_000).toISOString(), maxOccupancy: 25 }),
    );
    const active = (await listBookerEventCredentials(ctxFor(DEV_COPROPERTY_A), KEY)).find((c) => c.reservationId === ridNow)!;
    const ok = await authReq(DEV_COPROPERTY_A, nasA, active.username, active.password);
    expect(ok.status).toBe(200);
    // RF-180: rlm_rest wire shape (flat control:<attr> keys, proven against FreeRADIUS 3.2.11).
    expect(await ok.json()).toEqual({
      "control:Auth-Type": { value: ["Accept"] },
      "control:Simultaneous-Use": { value: [25] },
    });
    expect((await authReq(DEV_COPROPERTY_A, nasA, active.username, "WRONGPASS1")).status).toBe(401);
  });

  test("a credential of copropiedad A never authorizes in B", async () => {
    const rid = randomUUID();
    await onReservationConfirmed(confirmed(rid, { startsAt: new Date(Date.now() - 3600_000).toISOString(), endsAt: new Date(Date.now() + 3600_000).toISOString() }));
    const [cred] = await listBookerEventCredentials(ctxFor(DEV_COPROPERTY_A), KEY);
    expect((await authReq(DEV_COPROPERTY_B, nasB, cred!.username, cred!.password)).status).toBe(401);
    expect(await listBookerEventCredentials(ctxFor(DEV_COPROPERTY_B), KEY)).toHaveLength(0);
  });

  test("the booker regenerates the password and the old one stops working (D-11)", async () => {
    const rid = randomUUID();
    await onReservationConfirmed(confirmed(rid, { startsAt: new Date(Date.now() - 3600_000).toISOString(), endsAt: new Date(Date.now() + 3600_000).toISOString() }));
    const [before] = await listBookerEventCredentials(ctxFor(DEV_COPROPERTY_A), KEY);
    const after = await regenerateEventPassword(ctxFor(DEV_COPROPERTY_A), before!.id, KEY);
    expect(after!.password).not.toBe(before!.password);
    expect((await authReq(DEV_COPROPERTY_A, nasA, before!.username, before!.password)).status).toBe(401);
    expect((await authReq(DEV_COPROPERTY_A, nasA, after!.username, after!.password)).status).toBe(200);
    const stranger = { ...ctxFor(DEV_COPROPERTY_A), userId: "someone-else" };
    expect(await regenerateEventPassword(stranger, before!.id, KEY)).toBeNull();
  });

  test("cancelling the reservation revokes the credential at once", async () => {
    const rid = randomUUID();
    await onReservationConfirmed(confirmed(rid, { startsAt: new Date(Date.now() - 3600_000).toISOString(), endsAt: new Date(Date.now() + 3600_000).toISOString() }));
    const [cred] = await listBookerEventCredentials(ctxFor(DEV_COPROPERTY_A), KEY);
    await onReservationCancelled({ ...confirmed(rid), type: "reservation.booking.cancelled.v1" });
    expect((await authReq(DEV_COPROPERTY_A, nasA, cred!.username, cred!.password)).status).toBe(401);
    expect(await listBookerEventCredentials(ctxFor(DEV_COPROPERTY_A), KEY)).toHaveLength(0);
  });

  test("HTTP: the booker lists and regenerates through the routes; other residents see nothing", async () => {
    const app = createApp();
    const call = (path: string, user: string, method = "GET") =>
      app.handle(new Request(`http://localhost${path}`, { method, headers: { "x-dev-user-id": user, "x-coproperty-id": DEV_COPROPERTY_A } }));
    const rid = randomUUID();
    await onReservationConfirmed(confirmed(rid, { bookerUserId: DEV_USER_ZETA }));
    const listed = (await (await call("/v1/wifi/event-credentials", DEV_USER_ZETA)).json()) as { credentials: Array<{ id: string; password: string }> };
    expect(listed.credentials).toHaveLength(1);
    const regenerated = await call(`/v1/wifi/event-credentials/${listed.credentials[0]!.id}/regenerate`, DEV_USER_ZETA, "POST");
    expect(regenerated.status).toBe(200);
    expect(regenerated.headers.get("cache-control")).toBe("no-store");
    const next = (await regenerated.json()) as { credential: { password: string } };
    expect(next.credential.password).not.toBe(listed.credentials[0]!.password);
    // DEV_USER_ALPHA is not the booker and holds no resident role in A.
    expect((await call("/v1/wifi/event-credentials", DEV_USER_ALPHA)).status).toBe(403);
  });
});
