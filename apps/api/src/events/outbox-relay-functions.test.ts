// Outbox relay functions (migration 0072) and the per-tenant relay against a real Postgres (ADR-024, ADR-020 section 3).
// Runs only when TEST_DATABASE_URL is set and migrations are applied. Fixtures use fresh UUIDs; event_store is
// append-only, so test rows stay in the table and every run builds its own streams. Tests that count pending rows
// for a tenant create a fresh tenant first, so rows left by other tests do not affect them.
import { beforeAll, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { coproperties, eventStore, managementCompanies } from "../db/schema.ts";
import { ownerTx } from "../tenant/owner-write.ts";
import { type DbTx, enterTenantContext, enterUserContext, RLS_APP_ROLE, withTenantContext } from "../tenant/rls.ts";
import { appendEvents } from "./event-store.ts";
import { listTenantsWithPending, relayPendingTenants, TenantScopedOutbox } from "./event-store-outbox.ts";
import { HandlerRegistry } from "./outbox-relay.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

/** Drizzle wraps driver errors; the Postgres message lives in `cause`. */
async function rejectionText(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    const err = e as { message?: string; cause?: { message?: string } };
    return `${err.message ?? ""} ${err.cause?.message ?? ""}`;
  }
  return "";
}

/** Calls the mark function on the given transaction. */
async function callMark(tx: DbTx, copropertyId: string, seqs: bigint[]): Promise<number> {
  const list = sql.join(
    seqs.map((s) => sql`${s.toString()}::bigint`),
    sql`, `,
  );
  const rows = await tx.execute<{ n: number }>(
    sql`select outbox_mark_published(${copropertyId}::uuid, array[${list}]::bigint[]) as n`,
  );
  return Number(rows[0]?.n);
}

/** Runs fn as gestiaph_app with no tenant context, the way the relay's list step does. */
function asAppRoleNoTenant<R>(fn: (tx: DbTx) => Promise<R>): Promise<R> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
    return fn(tx);
  });
}

/** Rows of event_store_pending_tenant for one tenant, read on the owner connection (the table has no RLS). */
async function pendingCount(copropertyId: string): Promise<number> {
  const rows = await db.execute<{ n: number }>(
    sql`select count(*)::int as n from event_store_pending_tenant where coproperty_id = ${copropertyId}::uuid`,
  );
  return Number(rows[0]?.n);
}

describe.skipIf(!enabled)("outbox relay functions (0072, Postgres)", () => {
  const mcId = crypto.randomUUID();
  const coA = crypto.randomUUID();
  const coB = crypto.randomUUID();
  const ctxA = { userId: `relay-test-${crypto.randomUUID()}`, copropertyId: coA, managementCompanyId: mcId };
  const ctxB = { ...ctxA, copropertyId: coB };

  /** Appends one event to a fresh stream of the tenant and returns that stream's id. */
  async function appendOne(scope: typeof ctxA): Promise<string> {
    const streamId = `coefficient:${crypto.randomUUID()}`;
    await withTenantContext(scope, (tx) =>
      appendEvents(tx, {
        copropertyId: scope.copropertyId,
        countryCode: "CO",
        streamId,
        expectedVersion: 0,
        events: [{ type: "coefficient.version.drafted.v1", payload: { secret: "do-not-list" } }],
      }),
    );
    return streamId;
  }

  /** Seqs of one stream, read through the owner connection scoped to the stream's tenant. */
  async function seqsOf(copropertyId: string, streamId: string): Promise<bigint[]> {
    const rows = await ownerTx(copropertyId, (tx) =>
      tx
        .select({ seq: eventStore.seq })
        .from(eventStore)
        .where(and(eq(eventStore.copropertyId, copropertyId), eq(eventStore.streamId, streamId))),
    );
    return rows.map((r) => r.seq);
  }

  async function unpublishedCount(copropertyId: string, streamId: string): Promise<number> {
    const rows = await ownerTx(copropertyId, (tx) =>
      tx
        .select({ seq: eventStore.seq })
        .from(eventStore)
        .where(and(eq(eventStore.streamId, streamId), sql`${eventStore.publishedAt} is null`)),
    );
    return rows.length;
  }

  /** A new coproperty of the test management company, so its pending rows belong to this test alone. */
  async function newTenant(): Promise<typeof ctxA> {
    const id = crypto.randomUUID();
    await ownerTx(id, (tx) =>
      tx.insert(coproperties).values({ id, managementCompanyId: mcId, displayName: "relay fresh", countryCode: "CO" }),
    );
    return { ...ctxA, copropertyId: id };
  }

  beforeAll(async () => {
    await ownerTx(coA, (tx) => tx.insert(managementCompanies).values({ id: mcId, legalName: "relay functions test" }));
    await ownerTx(coA, (tx) =>
      tx.insert(coproperties).values([
        { id: coA, managementCompanyId: mcId, displayName: "relay A", countryCode: "CO" },
        { id: coB, managementCompanyId: mcId, displayName: "relay B", countryCode: "CO" },
      ]),
    );
  });

  test("tenant A cannot mark tenant B's events: foreign seqs count 0 and B stays unpublished", async () => {
    const streamB = await appendOne(ctxB);
    const seqsB = await seqsOf(coB, streamB);
    expect(seqsB.length).toBe(1);

    const counted = await withTenantContext(ctxA, (tx) => callMark(tx, coA, seqsB));
    expect(counted).toBe(0);
    expect(await unpublishedCount(coB, streamB)).toBe(1);
  });

  test("tenant A cannot name tenant B as the target: the function refuses when context and target differ", async () => {
    const streamB = await appendOne(ctxB);
    const seqsB = await seqsOf(coB, streamB);
    const message = await rejectionText(withTenantContext(ctxA, (tx) => callMark(tx, coB, seqsB)));
    expect(message).toContain("tenant context missing or different");
    expect(await unpublishedCount(coB, streamB)).toBe(1);
  });

  test("mark without tenant context fails closed", async () => {
    const streamA = await appendOne(ctxA);
    const seqsA = await seqsOf(coA, streamA);
    const message = await rejectionText(asAppRoleNoTenant((tx) => callMark(tx, coA, seqsA)));
    expect(message).toContain("tenant context missing or different");
    expect(await unpublishedCount(coA, streamA)).toBe(1);
  });

  test("list returns coproperty ids only and includes tenants with pending events", async () => {
    await appendOne(ctxA);
    await appendOne(ctxB);
    const rows = await asAppRoleNoTenant((tx) =>
      tx.execute<Record<string, unknown>>(sql`select * from outbox_list_tenants_with_pending(500)`),
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(Object.keys(row)).toEqual(["outbox_list_tenants_with_pending"]);

    const tenants = await listTenantsWithPending(500);
    expect(tenants).toContain(coA);
    expect(tenants).toContain(coB);
    for (const id of tenants) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  test("list clamps the limit: 0 or negative means 1, and the result never exceeds the cap", async () => {
    expect((await listTenantsWithPending(1)).length).toBeLessThanOrEqual(1);
    const capped = await asAppRoleNoTenant((tx) =>
      tx.execute(sql`select * from outbox_list_tenants_with_pending(1000000)`),
    );
    expect(capped.length).toBeLessThanOrEqual(500);
    const floored = await asAppRoleNoTenant((tx) =>
      tx.execute(sql`select * from outbox_list_tenants_with_pending(-5)`),
    );
    expect(floored.length).toBeLessThanOrEqual(1);
  });

  test("a tenant's first unpublished event adds the tenant to the pending table", async () => {
    const fresh = await newTenant();
    expect(await pendingCount(fresh.copropertyId)).toBe(0);
    await appendOne(fresh);
    expect(await pendingCount(fresh.copropertyId)).toBe(1);
    await appendOne(fresh);
    expect(await pendingCount(fresh.copropertyId)).toBe(1);
  });

  test("marking every pending event of a tenant removes it from the pending table", async () => {
    const fresh = await newTenant();
    const s1 = await appendOne(fresh);
    const s2 = await appendOne(fresh);
    const seqs = [...(await seqsOf(fresh.copropertyId, s1)), ...(await seqsOf(fresh.copropertyId, s2))];
    expect(seqs.length).toBe(2);
    await new TenantScopedOutbox(fresh.copropertyId).markPublished(seqs);
    expect(await pendingCount(fresh.copropertyId)).toBe(0);
  });

  test("marking some pending events leaves the tenant in the pending table", async () => {
    const fresh = await newTenant();
    const s1 = await appendOne(fresh);
    await appendOne(fresh);
    const seqs = await seqsOf(fresh.copropertyId, s1);
    await new TenantScopedOutbox(fresh.copropertyId).markPublished(seqs);
    expect(await pendingCount(fresh.copropertyId)).toBe(1);
  });

  test("an append that has not committed yet keeps the tenant listed when another tenant transaction marks", async () => {
    // Deterministic two-connection interleaving. T1 appends an event and holds its transaction open. T2 marks the
    // tenant's earlier, committed event. Without the tenant advisory lock, T2's EXISTS would not see T1's uncommitted
    // event and would delete the pending row, so T1's event would never be relayed.
    const fresh = await newTenant();
    const committed = await appendOne(fresh);
    const committedSeqs = await seqsOf(fresh.copropertyId, committed);

    let releaseT1!: () => void;
    const t1Hold = new Promise<void>((resolve) => {
      releaseT1 = resolve;
    });
    const uncommittedStream = `coefficient:${crypto.randomUUID()}`;
    const t1 = db.transaction(async (tx) => {
      await enterUserContext(tx, fresh.userId);
      await enterTenantContext(tx, fresh);
      await appendEvents(tx, {
        copropertyId: fresh.copropertyId,
        countryCode: "CO",
        streamId: uncommittedStream,
        expectedVersion: 0,
        events: [{ type: "coefficient.version.drafted.v1", payload: { secret: "race" } }],
      });
      await t1Hold;
    });
    // Let T1 insert its row first. Then start T2, which waits on the tenant lock if T1 already holds it.
    await new Promise((resolve) => setTimeout(resolve, 200));
    const t2 = new TenantScopedOutbox(fresh.copropertyId).markPublished(committedSeqs);
    await new Promise((resolve) => setTimeout(resolve, 200));
    releaseT1();
    await t1;
    await t2;

    expect(await unpublishedCount(fresh.copropertyId, committed)).toBe(0);
    expect(await unpublishedCount(fresh.copropertyId, uncommittedStream)).toBe(1);
    expect(await pendingCount(fresh.copropertyId)).toBe(1);
  });

  test("gestiaph_app can only SELECT the pending table: INSERT, UPDATE and DELETE are denied", async () => {
    const privs = await db.execute<{ s: boolean; i: boolean; u: boolean; d: boolean; pub: boolean }>(sql`
      select has_table_privilege(${RLS_APP_ROLE}, 'event_store_pending_tenant', 'SELECT') as s,
             has_table_privilege(${RLS_APP_ROLE}, 'event_store_pending_tenant', 'INSERT') as i,
             has_table_privilege(${RLS_APP_ROLE}, 'event_store_pending_tenant', 'UPDATE') as u,
             has_table_privilege(${RLS_APP_ROLE}, 'event_store_pending_tenant', 'DELETE') as d,
             has_table_privilege('public', 'event_store_pending_tenant', 'SELECT') as pub`);
    expect(privs[0]).toEqual({ s: true, i: false, u: false, d: false, pub: false });

    const fresh = await newTenant();
    await appendOne(fresh);
    const ins = await rejectionText(
      asAppRoleNoTenant((tx) =>
        tx.execute(sql`insert into event_store_pending_tenant (coproperty_id) values (${fresh.copropertyId}::uuid)`),
      ),
    );
    expect(ins).toContain("permission denied");
    const upd = await rejectionText(
      asAppRoleNoTenant((tx) => tx.execute(sql`update event_store_pending_tenant set pending_seq = default`)),
    );
    expect(upd).toContain("permission denied");
    const del = await rejectionText(asAppRoleNoTenant((tx) => tx.execute(sql`delete from event_store_pending_tenant`)));
    expect(del).toContain("permission denied");
    expect(await pendingCount(fresh.copropertyId)).toBe(1);
  });

  test("no policy named event_store_outbox_relay_list exists, and no function reads app.outbox_relay_list", async () => {
    const [policies] = await db.execute<{ n: number }>(
      sql`select count(*)::int as n from pg_policies where policyname = 'event_store_outbox_relay_list'`,
    );
    expect(Number(policies?.n)).toBe(0);
    const [sources] = await db.execute<{ n: number }>(
      sql`select count(*)::int as n from pg_proc where prosrc like '%outbox_relay_list%'`,
    );
    expect(Number(sources?.n)).toBe(0);
  });

  test("EXECUTE is granted to gestiaph_app only", async () => {
    const fnSigs = ["outbox_list_tenants_with_pending(integer)", "outbox_mark_published(uuid,bigint[])"];
    for (const sig of fnSigs) {
      const rows = await db.execute<{ pub: boolean; app: boolean }>(sql`
        select has_function_privilege('public', ${sig}, 'EXECUTE') as pub,
               has_function_privilege(${RLS_APP_ROLE}, ${sig}, 'EXECUTE') as app`);
      expect(rows[0]?.pub).toBe(false);
      expect(rows[0]?.app).toBe(true);
    }
  });

  test("the trigger function is SECURITY DEFINER with a pinned search_path and no EXECUTE for PUBLIC or gestiaph_app", async () => {
    const rows = await db.execute<{ secdef: boolean; cfg: string[] | null; pub: boolean; app: boolean }>(sql`
      select p.prosecdef as secdef,
             p.proconfig as cfg,
             has_function_privilege('public', p.oid, 'EXECUTE') as pub,
             has_function_privilege(${RLS_APP_ROLE}, p.oid, 'EXECUTE') as app
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = 'event_store_track_pending'`);
    expect(rows.length).toBe(1);
    expect(rows[0]?.secdef).toBe(true);
    expect(rows[0]?.cfg?.some((c: string) => c.startsWith("search_path="))).toBe(true);
    expect(rows[0]?.cfg).toContain("search_path=pg_catalog, public, pg_temp");
    expect(rows[0]?.cfg).toContain("lock_timeout=3s");
    expect(rows[0]?.pub).toBe(false);
    expect(rows[0]?.app).toBe(false);
  });

  test("the list function and mark function pin search_path with pg_temp last", async () => {
    const rows = await db.execute<{ name: string; cfg: string[] | null }>(sql`
      select p.proname as name, p.proconfig as cfg
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname in ('outbox_list_tenants_with_pending', 'outbox_mark_published')`);
    expect(rows.length).toBe(2);
    for (const row of rows) expect(row.cfg).toContain("search_path=pg_catalog, public, pg_temp");
  });

  test("the pending table has no timestamp column and orders by pending_seq (identity)", async () => {
    const cols = await db.execute<{ column_name: string; data_type: string; is_identity: string }>(sql`
      select column_name, data_type, is_identity
        from information_schema.columns
       where table_schema = 'public' and table_name = 'event_store_pending_tenant'`);
    const byName = new Map(cols.map((c) => [c.column_name, c]));
    expect(byName.get("pending_seq")?.data_type).toBe("bigint");
    expect(byName.get("pending_seq")?.is_identity).toBe("YES");
    for (const c of cols) expect(c.data_type).not.toContain("timestamp");

    const fresh = await newTenant();
    const other = await newTenant();
    await appendOne(fresh);
    await appendOne(other);
    const ids = await asAppRoleNoTenant((tx) =>
      tx.execute<{ id: string }>(sql`select o as id from outbox_list_tenants_with_pending(500) as o`),
    );
    const order = ids.map((r) => r.id);
    expect(order.indexOf(fresh.copropertyId)).toBeGreaterThanOrEqual(0);
    expect(order.indexOf(fresh.copropertyId)).toBeLessThan(order.indexOf(other.copropertyId));
  });

  test("a role other than gestiaph_app cannot EXECUTE (end to end, when the connection may create a role)", async () => {
    const probe = `outbox_fn_probe_${crypto.randomUUID().replaceAll("-", "")}`;
    let created = false;
    try {
      await db.execute(sql`CREATE ROLE ${sql.identifier(probe)} NOLOGIN`);
      created = true;
    } catch {
      created = false;
    }
    if (!created) {
      // The owner connection has no CREATEROLE here, so the ACL check above is the proof for this run.
      console.warn("outbox relay functions: no CREATEROLE on this connection, end-to-end EXECUTE probe skipped");
      return;
    }
    try {
      await db.execute(sql`GRANT ${sql.identifier(probe)} TO CURRENT_USER`);
      const message = await rejectionText(
        db.transaction(async (tx) => {
          await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(probe)}`);
          await tx.execute(sql`select outbox_list_tenants_with_pending(1)`);
        }),
      );
      expect(message).toContain("permission denied");
    } finally {
      await db.execute(sql`REVOKE ${sql.identifier(probe)} FROM CURRENT_USER`);
      await db.execute(sql`DROP ROLE ${sql.identifier(probe)}`);
    }
  });

  test("mark is idempotent: the second call on the same seqs updates nothing", async () => {
    const streamA = await appendOne(ctxA);
    const seqsA = await seqsOf(coA, streamA);
    const adapter = new TenantScopedOutbox(coA);
    await adapter.markPublished(seqsA);
    await adapter.markPublished(seqsA);
    const second = await withTenantContext(ctxA, (tx) => callMark(tx, coA, seqsA));
    expect(second).toBe(0);
    expect(await unpublishedCount(coA, streamA)).toBe(0);
  });

  test("relayPendingTenants drains pending events of every tenant through the per-tenant scope", async () => {
    const streamA = await appendOne(ctxA);
    const streamB = await appendOne(ctxB);
    const seen: string[] = [];
    const registry = new HandlerRegistry();
    registry.register("coefficient", "relay-test-probe", (e) => void seen.push(e.streamId));

    const res = await relayPendingTenants(registry, { maxPerTenant: 1000, tenantLimit: 500 });
    expect(res.failed).toEqual([]);
    expect(res.tenants).toBeGreaterThan(0);
    expect(seen).toContain(streamA);
    expect(seen).toContain(streamB);
    expect(await unpublishedCount(coA, streamA)).toBe(0);
    expect(await unpublishedCount(coB, streamB)).toBe(0);
  });

  /** Lock key the trigger takes for a tenant: hashtextextended(salt || ':' || coproperty_id), salt read as the owner. */
  async function triggerLockKey(copropertyId: string): Promise<string> {
    const rows = await db.execute<{ k: string }>(sql`
      select hashtextextended((select l.salt from event_store_lock_salt as l) || ':' || ${copropertyId}::uuid::text, 0)::text as k`);
    return rows[0]?.k ?? "";
  }

  /** Lock key of the pre-salt design, hashtextextended('event_store_pending_tenant:' || coproperty_id). */
  async function oldLockKey(copropertyId: string): Promise<string> {
    const rows = await db.execute<{ k: string }>(sql`
      select hashtextextended('event_store_pending_tenant:' || ${copropertyId}::uuid::text, 0)::text as k`);
    return rows[0]?.k ?? "";
  }

  /**
   * Opens a gestiaph_app transaction that takes an exclusive advisory lock on key and holds it until release() is
   * called. acquired resolves once the lock is held.
   */
  function holdExclusive(key: string): { acquired: Promise<void>; release: () => void; done: Promise<void> } {
    let release!: () => void;
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    let markAcquired!: () => void;
    const acquired = new Promise<void>((resolve) => {
      markAcquired = resolve;
    });
    const done = db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
      await tx.execute(sql`select pg_advisory_xact_lock(${key}::bigint)`);
      markAcquired();
      await hold;
    });
    return { acquired, release, done };
  }

  test("gestiaph_app has no privilege on event_store_lock_salt and cannot SELECT, INSERT, UPDATE or DELETE it", async () => {
    const privs = await db.execute<{ s: boolean; i: boolean; u: boolean; d: boolean; pub: boolean }>(sql`
      select has_table_privilege(${RLS_APP_ROLE}, 'event_store_lock_salt', 'SELECT') as s,
             has_table_privilege(${RLS_APP_ROLE}, 'event_store_lock_salt', 'INSERT') as i,
             has_table_privilege(${RLS_APP_ROLE}, 'event_store_lock_salt', 'UPDATE') as u,
             has_table_privilege(${RLS_APP_ROLE}, 'event_store_lock_salt', 'DELETE') as d,
             has_table_privilege('public', 'event_store_lock_salt', 'SELECT') as pub`);
    expect(privs[0]).toEqual({ s: false, i: false, u: false, d: false, pub: false });

    const sel = await rejectionText(
      asAppRoleNoTenant((tx) => tx.execute(sql`select salt from event_store_lock_salt`)),
    );
    expect(sel).toContain("permission denied");
    const ins = await rejectionText(
      asAppRoleNoTenant((tx) => tx.execute(sql`insert into event_store_lock_salt (id, salt) values (false, 'x')`)),
    );
    expect(ins).toContain("permission denied");
    const upd = await rejectionText(
      asAppRoleNoTenant((tx) => tx.execute(sql`update event_store_lock_salt set salt = 'x'`)),
    );
    expect(upd).toContain("permission denied");
    const del = await rejectionText(asAppRoleNoTenant((tx) => tx.execute(sql`delete from event_store_lock_salt`)));
    expect(del).toContain("permission denied");
  });

  test("event_store_lock_salt holds exactly one row, with id true and a non-empty salt", async () => {
    const rows = await db.execute<{ n: number; id: boolean; salt_len: number }>(sql`
      select count(*)::int as n, bool_and(id) as id, max(length(salt))::int as salt_len from event_store_lock_salt`);
    expect(Number(rows[0]?.n)).toBe(1);
    expect(rows[0]?.id).toBe(true);
    expect(Number(rows[0]?.salt_len)).toBeGreaterThan(0);
  });

  test("the pre-salt key is not the key the trigger takes", async () => {
    const fresh = await newTenant();
    const oldKey = await oldLockKey(fresh.copropertyId);
    const newKey = await triggerLockKey(fresh.copropertyId);
    expect(oldKey).not.toBe("");
    expect(newKey).not.toBe("");
    expect(newKey).not.toBe(oldKey);
  });

  test("an exclusive lock on the pre-salt key does not block a tenant append (not blocked within 1 second)", async () => {
    const fresh = await newTenant();
    const holder = holdExclusive(await oldLockKey(fresh.copropertyId));
    await holder.acquired;
    try {
      const started = performance.now();
      await appendOne(fresh);
      const elapsed = performance.now() - started;
      expect(elapsed).toBeLessThan(1000);
    } finally {
      holder.release();
      await holder.done;
    }
    expect(await pendingCount(fresh.copropertyId)).toBe(1);
  });

  test("control: an exclusive lock on the salted key does block the append until it is released", async () => {
    const fresh = await newTenant();
    const holder = holdExclusive(await triggerLockKey(fresh.copropertyId));
    await holder.acquired;
    let appended = false;
    const pending = appendOne(fresh).then(() => {
      appended = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const blockedWhileHeld = appended === false;
    holder.release();
    await holder.done;
    await pending;
    expect(blockedWhileHeld).toBe(true);
    expect(appended).toBe(true);
  });

  test("an append works normally: the event is stored unpublished and the tenant is listed as pending", async () => {
    const fresh = await newTenant();
    const stream = await appendOne(fresh);
    expect(await unpublishedCount(fresh.copropertyId, stream)).toBe(1);
    expect(await pendingCount(fresh.copropertyId)).toBe(1);
  });
});
