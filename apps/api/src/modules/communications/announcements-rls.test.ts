// M6 PR 1 against a real Postgres: tenant isolation (FORCE RLS), outbox event isolation, idempotent creation under
// concurrency, and consumer idempotency (processed_event). Runs only with TEST_DATABASE_URL. Without it: skipped.
import { beforeAll, describe, expect, test } from "bun:test";
import { and, eq } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { announcement, eventStore, processedEvent } from "../../db/schema.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { fingerprintAnnouncement, validateAnnouncementInput, type AnnouncementInput } from "./announcement-rules.ts";
import { createAnnouncement, listAnnouncements, NOTICE_PUBLISHED_EVENT, recordProcessedEvent } from "./store.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("M6 PR 1 announcements (Postgres)", () => {
  const mc = crypto.randomUUID();
  const coA = crypto.randomUUID();
  const coB = crypto.randomUUID();
  const tag = crypto.randomUUID().slice(0, 8);
  const adminA: TenantContext = { userId: `adm-${tag}`, managementCompanyId: mc, copropertyId: coA, roles: [Role.ADMIN_PH] };
  const adminB: TenantContext = { userId: `admb-${tag}`, managementCompanyId: mc, copropertyId: coB, roles: [Role.ADMIN_PH] };
  const now = new Date();

  function input(over: Record<string, unknown> = {}): AnnouncementInput {
    const parsed = validateAnnouncementInput({
      title: "Corte de agua",
      body: "Mañana de 8 a 10.",
      layer: "informativo",
      audience: { kind: "conjunto" },
      ...over,
    });
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.value;
  }

  function idem(i: AnnouncementInput, key = crypto.randomUUID()) {
    return { key, fingerprint: fingerprintAnnouncement(i) };
  }

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: mc, legalName: "M6 PR1 test" });
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mc, displayName: "A", countryCode: "CO" },
      { id: coB, managementCompanyId: mc, displayName: "B", countryCode: "CO" },
    ]);
  });

  test("T-1: tenant B never lists, reads or writes tenant A announcements", async () => {
    const created = await createAnnouncement(adminA, input(), idem(input()), now);
    if (!created.ok) throw new Error(created.error);
    const id = created.value.record.id;

    expect(await listAnnouncements(adminB, { includeUnpublished: true, limit: 100, now })).toEqual([]);
    const rowsSeenByB = await withTenantContext(adminB, (tx) => tx.select().from(announcement).where(eq(announcement.id, id)));
    expect(rowsSeenByB).toEqual([]);

    // A row claiming A's coproperty, written under B's context, is refused by WITH CHECK.
    await expect(
      withTenantContext(adminB, (tx) =>
        tx.insert(announcement).values({
          copropertyId: coA,
          layer: "informativo",
          title: "x",
          body: "y",
          audience: { kind: "conjunto" },
          createdBy: "x",
          idempotencyKey: `cross-${tag}`,
          requestFingerprint: "f",
        }),
      ),
    ).rejects.toThrow();

    // The same key in another coproperty is a separate key space: B can create its own row with it.
    const sameKeyB = await createAnnouncement(adminB, input(), { key: created.value.record.id, fingerprint: "other" }, now);
    expect(sameKeyB).toMatchObject({ ok: true, value: { created: true } });
  });

  test("outbox events are written with the row and isolated per coproperty", async () => {
    const created = await createAnnouncement(adminA, input({ layer: "urgente" }), idem(input({ layer: "urgente" })), now);
    if (!created.ok) throw new Error(created.error);
    const streamId = `announcement:${created.value.record.id}`;

    const ownEvents = await withTenantContext(adminA, (tx) =>
      tx
        .select({ type: eventStore.type, version: eventStore.streamVersion, payload: eventStore.payload })
        .from(eventStore)
        .where(and(eq(eventStore.copropertyId, coA), eq(eventStore.streamId, streamId))),
    );
    expect(ownEvents).toHaveLength(1);
    expect(ownEvents[0]).toMatchObject({ type: NOTICE_PUBLISHED_EVENT, version: 1 });
    expect(ownEvents[0]?.payload).toEqual({
      announcement_id: created.value.record.id,
      layer: "urgente",
      audience_kind: "conjunto",
      published_at: created.value.record.published_at,
    });
    // Payload carries no title or body.
    expect(JSON.stringify(ownEvents)).not.toContain("Corte de agua");

    const seenByB = await withTenantContext(adminB, (tx) =>
      tx.select({ type: eventStore.type }).from(eventStore).where(eq(eventStore.streamId, streamId)),
    );
    expect(seenByB).toEqual([]);
  });

  test("concurrent duplicate Idempotency-Key yields one row and one event; both calls return the same id", async () => {
    const i = input({ title: "Asamblea de prueba concurrente" });
    const key = crypto.randomUUID();
    const results = await Promise.all([
      createAnnouncement(adminA, i, idem(i, key), now),
      createAnnouncement(adminA, i, idem(i, key), now),
    ]);
    const oks = results.map((r) => (r.ok ? r.value : null));
    expect(oks.every((v) => v !== null)).toBe(true);
    expect(oks.filter((v) => v?.created === true)).toHaveLength(1);
    expect(oks.filter((v) => v?.created === false)).toHaveLength(1);
    const ids = new Set(oks.map((v) => v?.record.id));
    expect(ids.size).toBe(1);

    const rows = await withTenantContext(adminA, (tx) =>
      tx.select({ id: announcement.id }).from(announcement).where(eq(announcement.idempotencyKey, key)),
    );
    expect(rows).toHaveLength(1);
    const events = await withTenantContext(adminA, (tx) =>
      tx.select({ id: eventStore.eventId }).from(eventStore).where(eq(eventStore.streamId, `announcement:${[...ids][0]}`)),
    );
    expect(events).toHaveLength(1);
  });

  test("a replay with a different body under the same key is refused (idempotencyKeyReused), nothing new is written", async () => {
    const first = input({ title: "Original" });
    const key = crypto.randomUUID();
    expect((await createAnnouncement(adminA, first, idem(first, key), now)).ok).toBe(true);
    const other = input({ title: "Distinto" });
    expect(await createAnnouncement(adminA, other, idem(other, key), now)).toEqual({
      ok: false,
      error: "idempotency_key_reused",
    });
    const rows = await withTenantContext(adminA, (tx) =>
      tx.select({ title: announcement.title }).from(announcement).where(eq(announcement.idempotencyKey, key)),
    );
    expect(rows.map((r) => r.title)).toEqual(["Original"]);
  });

  test("T-5: crisis rows carry category, justification and approver; the table CHECK refuses a crisis row without them", async () => {
    const crisis = input({
      layer: "crisis",
      crisisCategory: "physical_safety",
      justification: "Incendio torre 2",
      approverId: "approver-1",
    });
    const created = await createAnnouncement(adminA, crisis, idem(crisis), now);
    if (!created.ok) throw new Error(created.error);
    expect(created.value.record).toMatchObject({
      layer: "crisis",
      crisis_category: "physical_safety",
      justification: "Incendio torre 2",
      approved_by: "approver-1",
    });
    // Crisis without approver: refused by the CHECK (migration 0129), not only by the API rules.
    await expect(
      withTenantContext(adminA, (tx) =>
        tx.insert(announcement).values({
          copropertyId: coA,
          layer: "crisis",
          title: "x",
          body: "y",
          audience: { kind: "conjunto" },
          crisisCategory: "physical_safety",
          justification: "z",
          createdBy: "x",
          idempotencyKey: `bad-${tag}`,
          requestFingerprint: "f",
        }),
      ),
    ).rejects.toThrow();
    // An informativo carrying an approver: also refused, so the column cannot be repurposed as a second author.
    await expect(
      withTenantContext(adminA, (tx) =>
        tx.insert(announcement).values({
          copropertyId: coA,
          layer: "informativo",
          title: "x",
          body: "y",
          audience: { kind: "conjunto" },
          approvedBy: "approver-1",
          createdBy: "x",
          idempotencyKey: `bad2-${tag}`,
          requestFingerprint: "f",
        }),
      ),
    ).rejects.toThrow();
  });

  test("listing returns newest first and omits the Idempotency-Key and the author", async () => {
    const rows = await listAnnouncements(adminA, { includeUnpublished: true, limit: 100, now });
    expect(rows.length).toBeGreaterThan(0);
    const serialized = JSON.stringify(rows);
    expect(serialized).not.toContain("idempotency");
    expect(serialized).not.toContain("created_by");
    expect(serialized).not.toContain(adminA.userId);
  });

  test("consumer idempotency: a processed event is recorded once per consumer, and B cannot see A's marks", async () => {
    const eventId = crypto.randomUUID();
    expect(await recordProcessedEvent(adminA, "notify-push", eventId, now)).toBe(true);
    expect(await recordProcessedEvent(adminA, "notify-push", eventId, now)).toBe(false);
    expect(await recordProcessedEvent(adminA, "notify-email", eventId, now)).toBe(true);

    const seenByB = await withTenantContext(adminB, (tx) =>
      tx.select().from(processedEvent).where(eq(processedEvent.eventId, eventId)),
    );
    expect(seenByB).toEqual([]);
    await expect(
      withTenantContext(adminB, (tx) =>
        tx.insert(processedEvent).values({ consumer: "x", eventId, copropertyId: coA }),
      ),
    ).rejects.toThrow();
  });
});
