// M17 against a real Postgres: tenant isolation (FORCE RLS), one vote per unit, receipt/ballot split, anonymous votes,
// membership-based eligibility, concurrency and result suppression.
// Runs only with TEST_DATABASE_URL and the poll migration applied. Without it: skipped.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import { user } from "../../db/auth-schema.ts";
import {
  eventStore,
  persons,
  poll,
  pollBallot,
  pollVote,
  unitMemberships,
  units,
} from "../../db/schema.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { castVote, closePoll, createPoll, getPoll, listPolls, pollResults, publishPoll } from "./store.ts";
import { validatePollInput } from "./poll-rules.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("M17 polls (Postgres)", () => {
  const mc = crypto.randomUUID();
  const coA = crypto.randomUUID();
  const coB = crypto.randomUUID();
  const tag = crypto.randomUUID().slice(0, 8);
  const admin: TenantContext = { userId: `adm-${tag}`, managementCompanyId: mc, copropertyId: coA, roles: [Role.ADMIN_PH] };
  const adminB: TenantContext = { userId: `admb-${tag}`, managementCompanyId: mc, copropertyId: coB, roles: [Role.ADMIN_PH] };
  const owners = [1, 2, 3, 4].map((n) => ({
    userId: `own${n}-${tag}`,
    unitId: crypto.randomUUID(),
    personId: crypto.randomUUID(),
    ctx: { userId: `own${n}-${tag}`, managementCompanyId: mc, copropertyId: coA, roles: [Role.COPROPIETARIO] } as TenantContext,
  }));
  // Extra fixtures for eligibility: one owner with two units, one owner whose only unit is a residente membership,
  // and one caller whose context role is residente but whose only membership is copropietario.
  const multi = {
    userId: `multi-${tag}`,
    personId: crypto.randomUUID(),
    units: [crypto.randomUUID(), crypto.randomUUID()],
    ctx: { userId: `multi-${tag}`, managementCompanyId: mc, copropertyId: coA, roles: [Role.COPROPIETARIO] } as TenantContext,
  };
  const mixed = {
    userId: `mixed-${tag}`,
    personId: crypto.randomUUID(),
    unitId: crypto.randomUUID(),
    ctx: { userId: `mixed-${tag}`, managementCompanyId: mc, copropertyId: coA, roles: [Role.COPROPIETARIO] } as TenantContext,
  };
  const mismatch = {
    userId: `mis-${tag}`,
    personId: crypto.randomUUID(),
    unitId: crypto.randomUUID(),
    ctx: { userId: `mis-${tag}`, managementCompanyId: mc, copropertyId: coA, roles: [Role.RESIDENTE] } as TenantContext,
  };

  const now = new Date();
  const input = (over: Record<string, unknown> = {}) => {
    const parsed = validatePollInput({
      title: "Piscina",
      kind: "votacion_simple",
      options: ["Sí", "No"],
      opensAt: new Date(now.getTime() - 60_000).toISOString(),
      closesAt: new Date(now.getTime() + 3_600_000).toISOString(),
      ...over,
    });
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.value;
  };

  async function seedUser(fixture: { userId: string; personId: string }, unitRows: Array<{ unitId: string; role: string }>) {
    await db.insert(user).values({ id: fixture.userId, name: fixture.userId, email: `${fixture.userId}@test.local`, emailVerified: true, createdAt: new Date(), updatedAt: new Date() });
    await ownerTx(coA, async (tx) => {
      for (const u of unitRows) {
        await tx.insert(units).values({ id: u.unitId, copropertyId: coA, countryCode: "CO", unitCode: u.unitId.slice(0, 6), unitType: "apartamento", kindCode: "apartamento" });
      }
      await tx.insert(persons).values({ id: fixture.personId, copropertyId: coA, countryCode: "CO", documentType: "CC", documentNumber: fixture.personId.slice(0, 8), userId: fixture.userId, fullName: fixture.userId });
      for (const u of unitRows) {
        await tx.insert(unitMemberships).values({ unitId: u.unitId, personId: fixture.personId, copropertyId: coA, role: u.role, validFrom: "2026-01-01" });
      }
    });
  }

  beforeAll(async () => {
    // Root rows are FORCE RLS tenant rows (migration 0083): the owner inserts each one in its own scope.
    await ownerInsertManagementCompanies({ id: mc, legalName: "M17 test" });
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mc, displayName: "A", countryCode: "CO" },
      { id: coB, managementCompanyId: mc, displayName: "B", countryCode: "CO" },
    ]);
    for (const o of owners) {
      await seedUser(o, [{ unitId: o.unitId, role: "copropietario" }]);
    }
    await seedUser(multi, multi.units.map((unitId) => ({ unitId, role: "copropietario" })));
    await seedUser(mixed, [{ unitId: mixed.unitId, role: "residente" }]);
    await seedUser(mismatch, [{ unitId: mismatch.unitId, role: "copropietario" }]);
  });

  afterAll(async () => {
    // event_store is append-only and publish/close write to it, so the coproperties stay (random ids, ephemeral test DB).
    for (const f of [...owners, multi, mixed, mismatch]) await db.delete(user).where(sql`id = ${f.userId}`);
  });

  test("tenant B never sees or changes tenant A polls", async () => {
    const created = await createPoll(admin, input(), now);
    expect(await listPolls(adminB, now)).toEqual([]);
    expect(await getPoll(adminB, created.id, now)).toBeNull();
    expect(await publishPoll(adminB, created.id, now)).toEqual({ ok: false, error: "poll_not_found" });
    await expect(
      withTenantContext(adminB, (tx) =>
        tx.insert(poll).values({
          copropertyId: coA,
          title: "x",
          kind: "sondeo",
          opensAt: now,
          closesAt: new Date(now.getTime() + 1000),
          disclaimerKey: "k",
          createdBy: "x",
        }),
      ),
    ).rejects.toThrow();
  });

  test("one vote per unit, no change by default, results hidden until close and suppressed below 3", async () => {
    const created = await createPoll(admin, input(), now);
    const [yes, no] = created.options;
    if (!yes || !no) throw new Error("options missing");
    expect((await publishPoll(admin, created.id, now)).ok).toBe(true);

    const [o1, o2] = owners;
    if (!o1 || !o2) throw new Error("owners");
    expect((await castVote(o1.ctx, created.id, [yes.id], null, now)).ok).toBe(true);
    expect(await castVote(o1.ctx, created.id, [no.id], null, now)).toEqual({ ok: false, error: "already_voted" });
    expect(await castVote(o1.ctx, created.id, [yes.id], o2.unitId, now)).toEqual({ ok: false, error: "unit_not_held" });
    expect(await pollResults(admin, created.id, now)).toEqual({ visible: false, reason: "not_closed" });

    expect((await castVote(o2.ctx, created.id, [yes.id], null, now)).ok).toBe(true);
    expect((await closePoll(admin, created.id, now)).ok).toBe(true);
    const small = await pollResults(admin, created.id, now);
    expect(small).toMatchObject({ visible: true, totalResponses: 2, suppressed: true });

    // The unit-level unique constraint is the last guard even if the decision were bypassed.
    await expect(
      withTenantContext(o1.ctx, (tx) => tx.insert(pollVote).values({ copropertyId: coA, pollId: created.id, unitId: o1.unitId })),
    ).rejects.toThrow();
  });

  test("non-anonymous ballots link to their receipt; a changed vote replaces the ballot of that receipt", async () => {
    const created = await createPoll(admin, input({ allowChange: true }), now);
    const [yes, no] = created.options;
    if (!yes || !no) throw new Error("options missing");
    await publishPoll(admin, created.id, now);
    const o4 = owners[3];
    if (!o4) throw new Error("owners");
    expect((await castVote(o4.ctx, created.id, [yes.id], null, now)).ok).toBe(true);
    expect(await castVote(o4.ctx, created.id, [no.id], null, now)).toEqual({ ok: true, value: { unitId: o4.unitId, changed: true } });

    const receipts = await withTenantContext(admin, (tx) => tx.select().from(pollVote).where(eq(pollVote.pollId, created.id)));
    const ballots = await withTenantContext(admin, (tx) => tx.select().from(pollBallot).where(eq(pollBallot.pollId, created.id)));
    expect(receipts).toHaveLength(1);
    expect(ballots).toHaveLength(1);
    expect(ballots[0]?.receiptId).toBe(receipts[0]?.id);
    expect(ballots[0]?.optionIds).toEqual([no.id]);
  });

  test("anonymous poll: ballots carry no receipt link and receipts carry no voter identity; enough votes unlock aggregate counts", async () => {
    const created = await createPoll(admin, input({ anonymous: true }), now);
    const [yes, no] = created.options;
    if (!yes || !no) throw new Error("options missing");
    await publishPoll(admin, created.id, now);
    for (const [i, o] of owners.entries()) {
      expect((await castVote(o.ctx, created.id, [i === 3 ? no.id : yes.id], null, now)).ok).toBe(true);
    }
    const receipts = await withTenantContext(admin, (tx) => tx.select().from(pollVote).where(eq(pollVote.pollId, created.id)));
    const ballots = await withTenantContext(admin, (tx) => tx.select().from(pollBallot).where(eq(pollBallot.pollId, created.id)));
    expect(receipts).toHaveLength(4);
    expect(receipts.every((r) => r.voterPersonId === null)).toBe(true);
    expect(ballots).toHaveLength(4);
    expect(ballots.every((b) => b.receiptId === null)).toBe(true);

    await closePoll(admin, created.id, now);
    // 3 yes and 1 no across 4 respondents: the no is under the minimum and its residual (1) is too small, so all are withheld.
    expect(await pollResults(admin, created.id, now)).toEqual({
      visible: true,
      totalResponses: 4,
      suppressed: true,
      options: [
        { optionId: yes.id, votes: null },
        { optionId: no.id, votes: null },
      ],
    });
  });

  test("concurrent double vote from one unit: one success, one alreadyVoted, no throw", async () => {
    const created = await createPoll(admin, input(), now);
    const [yes] = created.options;
    if (!yes) throw new Error("options missing");
    await publishPoll(admin, created.id, now);
    const o3 = owners[2];
    if (!o3) throw new Error("owners");
    const results = await Promise.all([
      castVote(o3.ctx, created.id, [yes.id], null, now),
      castVote(o3.ctx, created.id, [yes.id], null, now),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toEqual([{ ok: false, error: "already_voted" }]);
    const ballots = await withTenantContext(admin, (tx) => tx.select().from(pollBallot).where(eq(pollBallot.pollId, created.id)));
    expect(ballots).toHaveLength(1);
  });

  test("a caller with two eligible units and no unitId gets unitRequired; naming one of them succeeds", async () => {
    const created = await createPoll(admin, input(), now);
    const [yes] = created.options;
    if (!yes) throw new Error("options missing");
    await publishPoll(admin, created.id, now);
    expect(await castVote(multi.ctx, created.id, [yes.id], null, now)).toEqual({ ok: false, error: "unit_required" });
    const [first] = multi.units;
    expect((await castVote(multi.ctx, created.id, [yes.id], first ?? null, now)).ok).toBe(true);
  });

  test("eligibility follows the membership role as well as the context role", async () => {
    const created = await createPoll(admin, input({ allowResidents: true }), now);
    const [yes] = created.options;
    if (!yes) throw new Error("options missing");
    await publishPoll(admin, created.id, now);
    // Context copropietario but the only membership is residente: not a copropietario unit.
    expect(await castVote(mixed.ctx, created.id, [yes.id], null, now)).toEqual({ ok: false, error: "forbidden_role" });
    // Context residente but the only membership is copropietario: not a residente unit.
    expect(await castVote(mismatch.ctx, created.id, [yes.id], null, now)).toEqual({ ok: false, error: "forbidden_role" });
  });

  test("publish and close append poll events with identifiers and counts only", async () => {
    const created = await createPoll(admin, input(), now);
    const [yes] = created.options;
    if (!yes) throw new Error("options missing");
    await publishPoll(admin, created.id, now);
    const o1 = owners[0];
    if (!o1) throw new Error("owners");
    await castVote(o1.ctx, created.id, [yes.id], null, now);
    await closePoll(admin, created.id, now);
    const events = await withTenantContext(admin, (tx) =>
      tx
        .select({ type: eventStore.type, payload: eventStore.payload })
        .from(eventStore)
        .where(and(eq(eventStore.copropertyId, coA), eq(eventStore.streamId, `poll:${created.id}`))),
    );
    expect(events.map((e) => e.type)).toEqual(["poll.poll.published.v1", "poll.poll.closed.v1"]);
    expect(events[1]?.payload).toEqual({ poll_id: created.id, respondents: 1 });
    expect(JSON.stringify(events)).not.toContain(o1.unitId);
  });
});
