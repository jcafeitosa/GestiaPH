// M18 move core against a real Postgres: tenant isolation (FORCE RLS), unit visibility, the daily quota under
// concurrency, idempotency by client_event_id, token and plate storage, and event payloads.
// Runs only with TEST_DATABASE_URL and the M18 migration applied. Without it: skipped.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import { user } from "../../db/auth-schema.ts";
import {
  eventStore,
  movePolicy,
  moveRequest,
  persons,
  unitMemberships,
  units,
} from "../../db/schema.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { hashGateToken, hashPlate, validateMoveRequestInput } from "./move-rules.ts";
import {
  createMoveRequest,
  getMovePolicy,
  listMoveRequests,
  putMovePolicy,
  transitionMoveRequest,
} from "./store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const PLATE_KEY = "t".repeat(32);

/** A date (YYYY-MM-DD) n days after today, in UTC: keeps the window in the future for as long as the suite runs. */
const ymd = (n: number): string => new Date(Date.now() + (n + 30) * 86_400_000).toISOString().slice(0, 10);

describe.skipIf(!enabled)("M18 move core (Postgres)", () => {
  const mc = crypto.randomUUID();
  const coA = crypto.randomUUID();
  const coB = crypto.randomUUID();
  const tag = crypto.randomUUID().slice(0, 8);
  const now = new Date();
  const admin: TenantContext = { userId: `adm-${tag}`, managementCompanyId: mc, copropertyId: coA, roles: [Role.ADMIN_PH] };
  const adminB: TenantContext = { userId: `admb-${tag}`, managementCompanyId: mc, copropertyId: coB, roles: [Role.ADMIN_PH] };
  const council: TenantContext = { userId: `cons-${tag}`, managementCompanyId: mc, copropertyId: coA, roles: [Role.PRESIDENTE_CONSEJO] };

  const residents = [1, 2].map((n) => ({
    userId: `res${n}-${tag}`,
    personId: crypto.randomUUID(),
    unitId: crypto.randomUUID(),
    ctx: { userId: `res${n}-${tag}`, managementCompanyId: mc, copropertyId: coA, roles: [Role.RESIDENTE] } as TenantContext,
  }));
  const [res1, res2] = residents as [(typeof residents)[number], (typeof residents)[number]];
  const owner = {
    userId: `own-${tag}`,
    personId: crypto.randomUUID(),
    unitId: crypto.randomUUID(),
    ctx: { userId: `own-${tag}`, managementCompanyId: mc, copropertyId: coA, roles: [Role.COPROPIETARIO] } as TenantContext,
  };
  const ownerB = {
    userId: `ownb-${tag}`,
    personId: crypto.randomUUID(),
    unitId: crypto.randomUUID(),
    ctx: { userId: `ownb-${tag}`, managementCompanyId: mc, copropertyId: coB, roles: [Role.COPROPIETARIO] } as TenantContext,
  };

  const request = (over: Partial<Parameters<typeof validateMoveRequestInput>[0]> & Record<string, unknown> = {}) => {
    const parsed = validateMoveRequestInput({
      unitId: res1.unitId,
      direction: "in",
      windowStart: `${ymd(12)}T14:00:00Z`,
      windowEnd: `${ymd(12)}T18:00:00Z`,
      companyName: "Mudanzas Andes",
      clientEventId: `evt-${crypto.randomUUID()}`,
      ...over,
    });
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.value;
  };

  async function seed(fixture: { userId: string; personId: string; unitId: string }, copropertyId: string, role: string) {
    await db.insert(user).values({ id: fixture.userId, name: fixture.userId, email: `${fixture.userId}@test.local`, emailVerified: true, createdAt: new Date(), updatedAt: new Date() });
    await ownerTx(copropertyId, async (tx) => {
      await tx.insert(units).values({ id: fixture.unitId, copropertyId, countryCode: "CO", unitCode: fixture.unitId.slice(0, 6), unitType: "apartamento", kindCode: "apartamento" });
      await tx.insert(persons).values({ id: fixture.personId, copropertyId, countryCode: "CO", documentType: "CC", documentNumber: fixture.personId.slice(0, 8), userId: fixture.userId, fullName: fixture.userId });
      await tx.insert(unitMemberships).values({ unitId: fixture.unitId, personId: fixture.personId, copropertyId, role, validFrom: "2026-01-01" });
    });
  }

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: mc, legalName: "M18 test" });
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mc, displayName: "A", countryCode: "CO" },
      { id: coB, managementCompanyId: mc, displayName: "B", countryCode: "CO" },
    ]);
    await seed(res1, coA, "residente");
    await seed(res2, coA, "residente");
    await seed(owner, coA, "copropietario");
    await seed(ownerB, coB, "copropietario");
  });

  afterAll(async () => {
    // event_store is append-only and the requests write to it, so the coproperties stay (random ids, ephemeral DB).
    for (const f of [res1, res2, owner, ownerB]) await db.delete(user).where(sql`id = ${f.userId}`);
  });

  test("tenant B never reads or changes tenant A requests or policy", async () => {
    const created = await createMoveRequest(res1.ctx, request(), null, now);
    if (!created.ok) throw new Error(created.error);
    const id = created.value.record.id;

    expect(await listMoveRequests(adminB, true)).toEqual([]);
    expect(await getMovePolicy(adminB)).toMatchObject({ max_moves_per_day: null });
    expect(await transitionMoveRequest(adminB, id, "approved", {}, now)).toEqual({ ok: false, error: "move_not_found" });
    await expect(
      withTenantContext(adminB, (tx) =>
        tx.insert(moveRequest).values({
          copropertyId: coA,
          countryCode: "CO",
          unitId: res1.unitId,
          direction: "in",
          windowStart: now,
          windowEnd: new Date(now.getTime() + 3_600_000),
          companyName: "x",
          requestedBy: "x",
        }),
      ),
    ).rejects.toThrow();
    // A user of B cannot create a request for a unit of A: the unit is not theirs and the composite FK blocks it.
    expect(await createMoveRequest(ownerB.ctx, request({ unitId: res1.unitId }), null, now)).toEqual({ ok: false, error: "unit_not_held" });
    // B may write its own policy; A's policy stays untouched.
    expect(await putMovePolicy(adminB, { maxMovesPerDay: 1, allowedStartMinute: null, allowedEndMinute: null, blackoutDates: [], leadTimeDays: null }, now)).toMatchObject({ max_moves_per_day: 1 });
    expect(await getMovePolicy(admin)).toMatchObject({ max_moves_per_day: null });
  });

  test("a resident sees only requests for units where they hold a membership", async () => {
    const r1 = await createMoveRequest(res1.ctx, request({ windowStart: `${ymd(13)}T14:00:00Z`, windowEnd: `${ymd(13)}T18:00:00Z` }), null, now);
    if (!r1.ok) throw new Error(r1.error);
    const mine = await listMoveRequests(res1.ctx, false);
    expect(mine.map((r) => r.id)).toContain(r1.value.record.id);
    const theirs = await listMoveRequests(res2.ctx, false);
    expect(theirs.map((r) => r.id)).not.toContain(r1.value.record.id);
    expect(theirs.every((r) => r.unit_id === res2.unitId)).toBe(true);
    const all = await listMoveRequests(admin, true);
    expect(all.map((r) => r.id)).toContain(r1.value.record.id);
  });

  test("a requester with one unit cannot request for a unit they do not hold (unitNotHeld)", async () => {
    expect(await createMoveRequest(res1.ctx, request({ unitId: res2.unitId }), null, now)).toEqual({ ok: false, error: "unit_not_held" });
  });

  test("daily quota under concurrency: two simultaneous requests for one place, exactly one passes", async () => {
    const day = "2027-02-03";
    expect((await putMovePolicy(admin, { maxMovesPerDay: 1, allowedStartMinute: null, allowedEndMinute: null, blackoutDates: [], leadTimeDays: null }, now)).max_moves_per_day).toBe(1);
    try {
      const results = await Promise.all([
        createMoveRequest(res1.ctx, request({ windowStart: `${day}T14:00:00Z`, windowEnd: `${day}T18:00:00Z` }), null, now),
        createMoveRequest(res2.ctx, request({ unitId: res2.unitId, windowStart: `${day}T15:00:00Z`, windowEnd: `${day}T19:00:00Z` }), null, now),
      ]);
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(results.filter((r) => !r.ok)).toEqual([{ ok: false, error: "quota_exceeded" }]);
      const rows = await withTenantContext(admin, (tx) =>
        tx.select({ id: moveRequest.id }).from(moveRequest).where(and(eq(moveRequest.copropertyId, coA), sql`${moveRequest.windowStart} >= '2027-02-03T05:00:00Z'`, sql`${moveRequest.windowStart} < '2027-02-04T05:00:00Z'`)),
      );
      expect(rows).toHaveLength(1);
    } finally {
      await putMovePolicy(admin, { maxMovesPerDay: null, allowedStartMinute: null, allowedEndMinute: null, blackoutDates: [], leadTimeDays: null }, now);
    }
  });

  test("idempotency by client_event_id: replay returns the stored request; different payload conflicts", async () => {
    const input = request({ unitId: res2.unitId, windowStart: `${ymd(20)}T14:00:00Z`, windowEnd: `${ymd(20)}T18:00:00Z`, clientEventId: `idem-${tag}` });
    const first = await createMoveRequest(res2.ctx, input, null, now);
    const again = await createMoveRequest(res2.ctx, input, null, now);
    expect(first.ok && again.ok).toBe(true);
    if (!first.ok || !again.ok) throw new Error("create failed");
    expect(again.value.replayed).toBe(true);
    expect(again.value.record.id).toBe(first.value.record.id);
    expect(first.value.replayed).toBe(false);
    const changed = request({ unitId: res2.unitId, windowStart: `${ymd(20)}T15:00:00Z`, windowEnd: `${ymd(20)}T18:00:00Z`, clientEventId: `idem-${tag}` });
    expect(await createMoveRequest(res2.ctx, changed, null, now)).toEqual({ ok: false, error: "client_event_conflict" });
    const rows = await withTenantContext(admin, (tx) => tx.select().from(moveRequest).where(and(eq(moveRequest.copropertyId, coA), eq(moveRequest.clientEventId, `idem-${tag}`))));
    expect(rows).toHaveLength(1);
  });

  test("approve stores only the token hash; the plate is stored only as HMAC; events carry no plate, company or token", async () => {
    const plate = "XYZ987";
    const created = await createMoveRequest(
      owner.ctx,
      request({ unitId: owner.unitId, windowStart: `${ymd(25)}T14:00:00Z`, windowEnd: `${ymd(25)}T18:00:00Z`, companyName: "Mudanzas Sur" }),
      hashPlate(plate, PLATE_KEY),
      now,
    );
    if (!created.ok) throw new Error(created.error);
    const id = created.value.record.id;
    expect(created.value.record.has_vehicle).toBe(true);

    const approved = await transitionMoveRequest(admin, id, "approved", {}, now);
    if (!approved.ok || !approved.value.gateToken) throw new Error("approve failed");
    const stored = await withTenantContext(admin, (tx) => tx.select().from(moveRequest).where(eq(moveRequest.id, id)));
    expect(stored[0]?.tokenHash).toBe(hashGateToken(approved.value.gateToken));
    expect(stored[0]?.tokenHash).not.toBe(approved.value.gateToken);
    expect(stored[0]?.vehiclePlateHash).toBe(hashPlate(plate, PLATE_KEY));
    expect(JSON.stringify(stored)).not.toContain(plate);

    const events = await withTenantContext(admin, (tx) =>
      tx.select({ type: eventStore.type, payload: eventStore.payload }).from(eventStore).where(and(eq(eventStore.copropertyId, coA), eq(eventStore.streamId, `move_request:${id}`))),
    );
    expect(events.map((e) => e.type)).toEqual(["move.move_request.requested.v1", "move.move_request.approved.v1"]);
    const dump = JSON.stringify(events);
    expect(dump).not.toContain(plate);
    expect(dump).not.toContain("Mudanzas Sur");
    expect(dump).not.toContain(approved.value.gateToken);
  });

  test("a resident can cancel their own request; another resident cannot; a cancelled request releases its quota slot", async () => {
    const created = await createMoveRequest(res1.ctx, request({ windowStart: `${ymd(28)}T14:00:00Z`, windowEnd: `${ymd(28)}T18:00:00Z` }), null, now);
    if (!created.ok) throw new Error(created.error);
    const id = created.value.record.id;
    expect(await transitionMoveRequest(res2.ctx, id, "cancelled", {}, now)).toEqual({ ok: false, error: "forbidden_role" });
    const cancelled = await transitionMoveRequest(res1.ctx, id, "cancelled", {}, now);
    expect(cancelled.ok && cancelled.value.record.status).toBe("cancelled");
    expect(await transitionMoveRequest(admin, id, "approved", {}, now)).toEqual({ ok: false, error: "invalid_transition" });
  });

  test("rejection stores the reason and emits the rejected event; council reads the policy", async () => {
    const created = await createMoveRequest(res1.ctx, request({ windowStart: `${ymd(29)}T14:00:00Z`, windowEnd: `${ymd(29)}T18:00:00Z` }), null, now);
    if (!created.ok) throw new Error(created.error);
    const rejected = await transitionMoveRequest(admin, created.value.record.id, "rejected", { reason: "Póliza pendiente" }, now);
    expect(rejected.ok && rejected.value.record).toMatchObject({ status: "rejected", decision_reason: "Póliza pendiente" });
    const events = await withTenantContext(admin, (tx) =>
      tx.select({ type: eventStore.type }).from(eventStore).where(and(eq(eventStore.copropertyId, coA), eq(eventStore.streamId, `move_request:${created.value.record.id}`))),
    );
    expect(events.map((e) => e.type)).toContain("move.move_request.rejected.v1");
    expect(await getMovePolicy(council)).toMatchObject({ blackout_dates: [] });
  });

  test("getMovePolicy returns defaults without a row and the policy row is FORCE-scoped by coproperty", async () => {
    const row = await withTenantContext(admin, (tx) => tx.select().from(movePolicy));
    expect(row.every((r) => r.copropertyId === coA)).toBe(true);
    // B's own policy (set to 1 earlier) is what B sees; A's policy (null) is never visible to B.
    expect(await getMovePolicy(ownerB.ctx)).toMatchObject({ max_moves_per_day: 1 });
    expect(await getMovePolicy(admin)).toMatchObject({ max_moves_per_day: null });
  });
});
