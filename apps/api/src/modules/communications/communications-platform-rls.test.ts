// M6 #559/#561/#563 against a real Postgres: FORCE RLS and policy target of the three new tenant tables,
// idempotent notification_request / delivery_attempt writes, tenant isolation and contact preferences.
// Runs only with TEST_DATABASE_URL. Without it: skipped.
import { beforeAll, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { contactPreference, deliveryAttempt, notificationRequest, persons, user } from "../../db/schema.ts";
import { defaultNotificationDeps } from "../../events/notification-consumer.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { fingerprintAnnouncement, validateAnnouncementInput } from "./announcement-rules.ts";
import {
  createAnnouncement,
  ensureNotificationRequest,
  listAnnouncementDeliveries,
  recordDeliveryAttempts,
  upsertContactPreference,
  usersOptedOut,
} from "./store.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("M6 communications platform tables (Postgres)", () => {
  const mc = crypto.randomUUID();
  const coA = crypto.randomUUID();
  const coB = crypto.randomUUID();
  const tag = crypto.randomUUID().slice(0, 8);
  const adminA: TenantContext = { userId: `adm-${tag}`, managementCompanyId: mc, copropertyId: coA, roles: [Role.ADMIN_PH] };
  const adminB: TenantContext = { userId: `admb-${tag}`, managementCompanyId: mc, copropertyId: coB, roles: [Role.ADMIN_PH] };
  const now = new Date();
  const personId = crypto.randomUUID();
  let announcementA: string;

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: mc, legalName: "M6 platform test" });
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mc, displayName: "A", countryCode: "CO" },
      { id: coB, managementCompanyId: mc, displayName: "B", countryCode: "CO" },
    ]);
    await ownerTx(coA, (tx) =>
      tx.insert(user).values({
        id: adminA.userId,
        name: "Admin A",
        email: `adm-${tag}@dev.test`,
        createdAt: now,
        updatedAt: now,
      }).onConflictDoNothing(),
    );
    await withTenantContext(adminA, (tx) =>
      tx.insert(persons).values({
        id: personId,
        copropertyId: coA,
        countryCode: "CO",
        documentType: "CC",
        documentNumber: `doc-${tag}`,
        userId: adminA.userId,
        fullName: "Admin A",
      }),
    );
    const parsed = validateAnnouncementInput({
      title: "Aviso de prueba",
      body: "Cuerpo de prueba.",
      layer: "informativo",
      audience: { kind: "conjunto" },
    });
    if (!parsed.ok) throw new Error(parsed.error);
    const created = await createAnnouncement(
      adminA,
      parsed.value,
      { key: crypto.randomUUID(), fingerprint: fingerprintAnnouncement(parsed.value) },
      now,
    );
    if (!created.ok) throw new Error(created.error);
    announcementA = created.value.record.id;
  });

  test("rule C: the three policies target gestiaph_app only and the tables are FORCE RLS", async () => {
    const rows = await ownerTx(coA, (tx) =>
      tx.execute<{ tablename: string; roles: string[]; forced: boolean }>(sql`
        select p.tablename, p.roles, c.relforcerowsecurity as forced
          from pg_policies p
          join pg_class c on c.relname = p.tablename and c.relkind = 'r'
         where p.schemaname = 'public'
           and p.tablename in ('contact_preference', 'delivery_attempt', 'notification_request')
         order by p.tablename`),
    );
    // Migration 0143 added a *_support_session_read policy (gestiaph_app) to each table; the tenant policy
    // remains, so each table now appears twice. The per-row assertions below cover every policy.
    expect([...new Set(rows.map((r) => r.tablename))].sort()).toEqual(["contact_preference", "delivery_attempt", "notification_request"]);
    for (const row of rows) {
      expect({ table: row.tablename, roles: row.roles, forced: row.forced }).toEqual({
        table: row.tablename,
        roles: ["gestiaph_app"],
        forced: true,
      });
    }
  });

  test("#563: the request is idempotent per dedupe key and isolated per coproperty", async () => {
    const dedupeKey = `communications.notice.published.v1:${announcementA}`;
    const first = await ensureNotificationRequest(
      adminA,
      { countryCode: "CO", category: "operativa", dedupeKey, sourceEventId: crypto.randomUUID(), announcementId: announcementA },
      now,
    );
    const second = await ensureNotificationRequest(
      adminA,
      { countryCode: "CO", category: "operativa", dedupeKey, sourceEventId: crypto.randomUUID(), announcementId: announcementA },
      now,
    );
    expect(first.created).toBe(true);
    expect(second).toEqual({ id: first.id, created: false });

    // The same dedupe key is a separate key space in another coproperty.
    const inB = await ensureNotificationRequest(
      adminB,
      { countryCode: "CO", category: "operativa", dedupeKey, sourceEventId: crypto.randomUUID() },
      now,
    );
    expect(inB.created).toBe(true);
    expect(inB.id).not.toBe(first.id);

    const seenByB = await withTenantContext(adminB, (tx) =>
      tx.select().from(notificationRequest).where(eq(notificationRequest.id, first.id)),
    );
    expect(seenByB).toEqual([]);

    await expect(
      withTenantContext(adminB, (tx) =>
        tx.insert(notificationRequest).values({
          copropertyId: coA,
          countryCode: "CO",
          category: "operativa",
          dedupeKey: `cross-${tag}`,
          sourceEventId: crypto.randomUUID(),
        }),
      ),
    ).rejects.toThrow();
  });

  test("#561: attempts are idempotent per (channel, provider_ref), listed per announcement and tenant-scoped", async () => {
    const request = await ensureNotificationRequest(
      adminA,
      {
        countryCode: "CO",
        category: "operativa",
        dedupeKey: `attempt:${tag}`,
        sourceEventId: crypto.randomUUID(),
        announcementId: announcementA,
      },
      now,
    );
    const rows = [
      { countryCode: "CO", requestId: request.id, recipientId: `res-${tag}`, channel: "in-app" as const, status: "delivered" as const, providerRef: `in-app:${request.id}:res-${tag}` },
      { countryCode: "CO", requestId: request.id, recipientId: `res-${tag}`, channel: "push" as const, status: "sent" as const, providerRef: `push:${request.id}:sub-${tag}` },
      { countryCode: "CO", requestId: request.id, recipientId: `res-${tag}`, channel: "email" as const, status: "queued" as const, providerRef: `email:${request.id}:res-${tag}` },
    ];
    expect(await recordDeliveryAttempts(adminA, rows, now)).toBe(3);
    // Same provider refs again: nothing new (send idempotency).
    expect(await recordDeliveryAttempts(adminA, rows, now)).toBe(0);

    const deliveries = await listAnnouncementDeliveries(adminA, announcementA);
    if (!deliveries.ok) throw new Error(deliveries.error);
    expect(deliveries.value.attempts.map((a) => a.channel).sort()).toEqual(["email", "in-app", "push"]);
    expect(deliveries.value.attempts.find((a) => a.channel === "push")).toMatchObject({ status: "sent", recipient_id: `res-${tag}` });

    // Another tenant cannot list the announcement nor point an attempt at its request.
    const byB = await listAnnouncementDeliveries(adminB, announcementA);
    expect(byB).toEqual({ ok: false, error: "not_found" });
    await expect(
      withTenantContext(adminB, (tx) =>
        tx.insert(deliveryAttempt).values({
          copropertyId: coB,
          countryCode: "CO",
          requestId: request.id,
          recipientId: "x",
          channel: "push",
          providerRef: `cross-push-${tag}`,
        }),
      ),
    ).rejects.toThrow();
  });

  test("#559: one current preference per (person, channel, category), rewritten on change, and opt-out is readable", async () => {
    const input = { channel: "push" as const, category: "operativa" as const, optIn: true };
    const on = await upsertContactPreference(adminA, input, "self_service", now);
    if (!on.ok) throw new Error(on.error);
    expect(on.value).toMatchObject({ person_id: personId, channel: "push", opt_in_at: now.toISOString(), opt_out_at: null });
    expect(await usersOptedOut(adminA, "push", "operativa", [adminA.userId])).toEqual(new Set());

    const off = await upsertContactPreference(adminA, { ...input, optIn: false }, "self_service", now);
    if (!off.ok) throw new Error(off.error);
    expect(off.value.person_id).toBe(personId);
    expect(off.value.opt_in_at).toBeNull();
    expect(off.value.opt_out_at).toBe(now.toISOString());
    expect(await usersOptedOut(adminA, "push", "operativa", [adminA.userId])).toEqual(new Set([adminA.userId]));
    // Another coproperty never reads A's preferences.
    expect(await usersOptedOut(adminB, "push", "operativa", [adminA.userId])).toEqual(new Set());

    const rows = await withTenantContext(adminA, (tx) =>
      tx.select().from(contactPreference).where(and(eq(contactPreference.personId, personId), eq(contactPreference.channel, "push"))),
    );
    expect(rows).toHaveLength(1);

    // Cross-tenant write is refused by WITH CHECK.
    await expect(
      withTenantContext(adminB, (tx) =>
        tx.insert(contactPreference).values({
          personId,
          copropertyId: coA,
          countryCode: "CO",
          channel: "push",
          category: "comercial",
          source: "x",
        }),
      ),
    ).rejects.toThrow();
  });

  test("#559: a user without a person row answers person_not_found", async () => {
    const stranger: TenantContext = { ...adminA, userId: `stranger-${tag}` };
    const res = await upsertContactPreference(stranger, { channel: "in-app", category: "operativa", optIn: true }, "self_service", now);
    expect(res).toEqual({ ok: false, error: "person_not_found" });
  });

  test("default consumer deps persist the request and attempts and read opt-outs under tenant RLS", async () => {
    const deps = defaultNotificationDeps();
    const dedupeKey = `default-deps:${tag}`;
    const input = {
      countryCode: "CO",
      category: "operativa" as const,
      dedupeKey,
      sourceEventId: crypto.randomUUID(),
      announcementId: announcementA,
    };
    const request = await deps.ensureNotificationRequest(coA, input);
    expect(request.created).toBe(true);
    expect(await deps.ensureNotificationRequest(coA, input)).toEqual({ id: request.id, created: false });
    const attempt = {
      countryCode: "CO",
      requestId: request.id,
      recipientId: adminA.userId,
      channel: "push" as const,
      status: "sent" as const,
      providerRef: `push:${request.id}:default-deps`,
    };
    expect(await deps.recordDeliveryAttempts(coA, [attempt])).toBe(1);
    expect(await deps.recordDeliveryAttempts(coA, [attempt])).toBe(0);

    const off = await upsertContactPreference(adminA, { channel: "push", category: "operativa", optIn: false }, "self_service", now);
    if (!off.ok) throw new Error(off.error);
    expect(await deps.optedOutUsers(coA, "push", "operativa", [adminA.userId])).toEqual(new Set([adminA.userId]));
  });
});
