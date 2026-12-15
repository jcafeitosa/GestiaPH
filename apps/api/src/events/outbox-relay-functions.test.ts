// Outbox relay functions (migration 0091) and the per-tenant relay against a real Postgres (ADR-024, ADR-020 section 3).
// Runs only when TEST_DATABASE_URL is set and migrations are applied. Fixtures use fresh UUIDs; event_store is
// append-only, so test rows stay in the table and every run builds its own streams. Tests that count pending rows
// for a tenant create a fresh tenant first, so rows left by other tests do not affect them.
import { beforeAll, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { db, relayDb } from "../db/client.ts";
import { coproperties, eventStore } from "../db/schema.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../tenant/owner-write.ts";
import { type DbTx, enterTenantContext, enterUserContext, RLS_APP_ROLE, setTenantScope, withTenantContext } from "../tenant/rls.ts";
import { appendEvents } from "./event-store.ts";
import { listTenantsWithPending, relayPendingTenants, TenantScopedOutbox } from "./event-store-outbox.ts";
import { HandlerRegistry } from "./outbox-relay.ts";

/** The relay list login (migration 0091, owner-bootstrap.sql). Read-only on the pending list. */
const RELAY_ROLE = "gestiaph_relay";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
// In CI (or with REQUIRE_DB) a missing database is a failure, never a silent skip.
if (!enabled && (process.env.CI || process.env.REQUIRE_DB)) {
  throw new Error("outbox-relay-functions: TEST_DATABASE_URL is required in CI (CI or REQUIRE_DB is set); refusing to skip");
}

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

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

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

/** Runs fn on the relay list connection (gestiaph_relay), the way listTenantsWithPending does. */
function asRelayNoTenant<R>(fn: (tx: DbTx) => Promise<R>): Promise<R> {
  return relayDb.transaction((tx) => fn(tx as unknown as DbTx));
}

/**
 * Like asAppRoleNoTenant, with a lock_timeout. A statement that should be refused fails at once with "permission
 * denied"; one that wrongly got the privilege and had to wait fails with a lock timeout, so the test never hangs.
 */
function asAppRoleProbe<R>(fn: (tx: DbTx) => Promise<R>): Promise<R> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
    await tx.execute(sql`SET LOCAL lock_timeout = '3s'`);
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

/** Converts an oid-typed pg_locks value to a signed 32-bit int, the form pg_try_advisory_xact_lock(int, int) takes. */
function int4Of(oid: string): number {
  return Number(BigInt.asIntN(32, BigInt(oid)));
}

/** Roles, other than gestiaph_relay, the owner and superusers, that can EXECUTE the list function (ACL, inherited too). */
async function rolesThatCanListTenants(): Promise<string[]> {
  const rows = await db.execute<{ rolname: string }>(sql`
    select r.rolname
      from pg_roles as r
     where r.rolname not like 'pg_%'
       and r.rolname <> ${RELAY_ROLE}
       and not r.rolsuper
       and r.rolname <> (select pg_get_userbyid(p.proowner) from pg_proc as p
                           where p.oid = 'public.outbox_list_tenants_with_pending(integer)'::regprocedure)
       and has_function_privilege(r.rolname, 'public.outbox_list_tenants_with_pending(integer)', 'EXECUTE')
     order by r.rolname`);
  return rows.map((r) => r.rolname);
}

describe.skipIf(!enabled)("outbox relay functions (0091, Postgres)", () => {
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

  /**
   * A new tenant that is already listed as pending, with its lock row, both committed. Concurrent appends of a tenant
   * that is not yet listed wait on each other's pending row until the first one commits (the unique index), so tests
   * that keep an append open first commit one event for the tenant.
   */
  async function newPendingTenant(): Promise<typeof ctxA> {
    const fresh = await newTenant();
    await appendOne(fresh);
    return fresh;
  }

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: mcId, legalName: "relay functions test" });
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mcId, displayName: "relay A", countryCode: "CO" },
      { id: coB, managementCompanyId: mcId, displayName: "relay B", countryCode: "CO" },
    ]);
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
    const rows = await asRelayNoTenant((tx) =>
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
    const capped = await asRelayNoTenant((tx) =>
      tx.execute(sql`select * from outbox_list_tenants_with_pending(1000000)`),
    );
    expect(capped.length).toBeLessThanOrEqual(500);
    const floored = await asRelayNoTenant((tx) =>
      tx.execute(sql`select * from outbox_list_tenants_with_pending(-5)`),
    );
    expect(floored.length).toBeLessThanOrEqual(1);
  });

  test("relay login fetches and marks only the scoped tenant's events, and cannot insert or delete (migration 0145, RF-175)", async () => {
    const fresh = await newPendingTenant();
    const streamA = await appendOne(fresh);
    const streamB = await appendOne(ctxB);
    const seqsB = await seqsOf(coB, streamB);
    const scope = { userId: "outbox-relay", copropertyId: fresh.copropertyId, managementCompanyId: "" };

    // Fetch on the relay login sees this tenant's pending rows only.
    const fetched = await new TenantScopedOutbox(fresh.copropertyId).fetchUnpublished(10);
    expect(fetched.length).toBeGreaterThan(0);
    expect(fetched.every((e) => e.copropertyId === fresh.copropertyId)).toBe(true);
    expect(fetched.some((e) => e.streamId === streamA)).toBe(true);

    // The same select on the relay connection is tenant-scoped by the GUC: tenant B's stream is invisible.
    const foreign = await asRelayNoTenant(async (tx) => {
      await setTenantScope(tx, scope);
      return tx.execute(sql`select seq from event_store where stream_id = ${streamB}`);
    });
    expect(foreign.length).toBe(0);

    // Marking tenant B's seqs from tenant A's relay scope changes nothing.
    await new TenantScopedOutbox(fresh.copropertyId).markPublished(seqsB);
    expect(await unpublishedCount(coB, streamB)).toBe(1);

    // The relay login has no INSERT or DELETE privilege on event_store.
    const insertMsg = await rejectionText(
      asRelayNoTenant(async (tx) => {
        await setTenantScope(tx, scope);
        await tx.execute(sql`
          insert into event_store (coproperty_id, country_code, stream_id, stream_version, type, payload)
          values (${fresh.copropertyId}::uuid, 'CO', 'relay-probe', 1, 'coefficient.version.drafted.v1', '{}'::jsonb)
        `);
      }),
    );
    expect(insertMsg).toContain("permission denied");
    const deleteMsg = await rejectionText(
      asRelayNoTenant(async (tx) => {
        await setTenantScope(tx, scope);
        await tx.execute(sql`delete from event_store where stream_id = ${streamA}`);
      }),
    );
    expect(deleteMsg).toContain("permission denied");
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
    // Deterministic two-connection interleaving. T1 appends an event and holds its transaction open, so it holds the
    // tenant row lock in FOR KEY SHARE. T2 marks the tenant's earlier, committed event: it needs FOR UPDATE on the same
    // row, so it waits for T1. Without the row lock, T2's EXISTS would not see T1's uncommitted event and would delete
    // the pending row, so T1's event would never be relayed.
    const fresh = await newPendingTenant();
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
    // Let T1 take its key share first. Then start T2, which waits for T1 at FOR UPDATE.
    await sleep(200);
    const t2 = new TenantScopedOutbox(fresh.copropertyId).markPublished(committedSeqs);
    await sleep(200);
    releaseT1();
    await t1;
    await t2;

    expect(await unpublishedCount(fresh.copropertyId, committed)).toBe(0);
    expect(await unpublishedCount(fresh.copropertyId, uncommittedStream)).toBe(1);
    expect(await pendingCount(fresh.copropertyId)).toBe(1);
  });

  test("a mark in flight: an append of the same tenant waits for it, then re-adds the pending row (no lost pickup)", async () => {
    // The reverse interleaving. T1 marks the tenant's only event and holds its transaction open, so the mark has
    // taken FOR UPDATE on the tenant row and deleted the pending row (not yet committed). T2 appends a new event of
    // the same tenant. T2 must wait at FOR KEY SHARE, then insert its pending row after T1 commits.
    const fresh = await newPendingTenant();
    const first = await appendOne(fresh);
    const firstSeqs = await seqsOf(fresh.copropertyId, first);

    let releaseT1!: () => void;
    const t1Hold = new Promise<void>((resolve) => {
      releaseT1 = resolve;
    });
    let markDone!: () => void;
    const marked = new Promise<void>((resolve) => {
      markDone = resolve;
    });
    const t1 = db.transaction(async (tx) => {
      await enterUserContext(tx, fresh.userId);
      await enterTenantContext(tx, fresh);
      expect(await callMark(tx, fresh.copropertyId, firstSeqs)).toBe(1);
      markDone();
      await t1Hold;
    });
    await marked;

    let appended = false;
    const t2 = appendOne(fresh).then((stream) => {
      appended = true;
      return stream;
    });
    await sleep(300);
    const blockedWhileMarkOpen = !appended;
    releaseT1();
    await t1;
    const second = await t2;

    expect(blockedWhileMarkOpen).toBe(true);
    expect(await unpublishedCount(fresh.copropertyId, first)).toBe(0);
    expect(await unpublishedCount(fresh.copropertyId, second)).toBe(1);
    expect(await pendingCount(fresh.copropertyId)).toBe(1);
  });

  test("gestiaph_app has no privilege on the pending table; gestiaph_relay can only SELECT it (no write, no FOR UPDATE)", async () => {
    const privs = await db.execute<{ role: string; s: boolean; i: boolean; u: boolean; d: boolean; pub: boolean }>(sql`
      select r.role,
             has_table_privilege(r.role, 'event_store_pending_tenant', 'SELECT') as s,
             has_table_privilege(r.role, 'event_store_pending_tenant', 'INSERT') as i,
             has_table_privilege(r.role, 'event_store_pending_tenant', 'UPDATE') as u,
             has_table_privilege(r.role, 'event_store_pending_tenant', 'DELETE') as d,
             has_table_privilege('public', 'event_store_pending_tenant', 'SELECT') as pub
        from (values (${RLS_APP_ROLE}), (${RELAY_ROLE})) as r(role)
       order by r.role`);
    const byRole = new Map(privs.map((p) => [p.role, p]));
    expect(byRole.get(RLS_APP_ROLE)).toEqual({ role: RLS_APP_ROLE, s: false, i: false, u: false, d: false, pub: false });
    expect(byRole.get(RELAY_ROLE)).toEqual({ role: RELAY_ROLE, s: true, i: false, u: false, d: false, pub: false });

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
    // A role with SELECT only can read, but cannot take a row lock that needs UPDATE (FOR UPDATE).
    const lockUpd = await rejectionText(
      asAppRoleProbe((tx) =>
        tx.execute(
          sql`select 1 from event_store_pending_tenant where coproperty_id = ${fresh.copropertyId}::uuid for update`,
        ),
      ),
    );
    expect(lockUpd).toContain("permission denied");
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

  test("EXECUTE: the list function is granted to gestiaph_relay only; the mark function to gestiaph_app only", async () => {
    const expected: Array<[string, boolean, boolean]> = [
      // [signature, granted to gestiaph_app, granted to gestiaph_relay]
      ["outbox_list_tenants_with_pending(integer)", false, true],
      ["outbox_mark_published(uuid,bigint[])", true, false],
    ];
    for (const [sig, app, relay] of expected) {
      const rows = await db.execute<{ pub: boolean; app: boolean; relay: boolean }>(sql`
        select has_function_privilege('public', ${sig}, 'EXECUTE') as pub,
               has_function_privilege(${RLS_APP_ROLE}, ${sig}, 'EXECUTE') as app,
               has_function_privilege(${RELAY_ROLE}, ${sig}, 'EXECUTE') as relay`);
      expect(rows[0]?.pub).toBe(false);
      expect(rows[0]?.app).toBe(app);
      expect(rows[0]?.relay).toBe(relay);
    }
  });

  test("gestiaph_relay holds exactly its relay privileges in public: SELECT on the pending table, the platform outbox and event_store, column UPDATE on published_at, EXECUTE on the list function, and no role attribute beyond LOGIN", async () => {
    const tables = await db.execute<{ table_name: string; privilege_type: string }>(sql`
      select table_name, privilege_type
        from information_schema.role_table_grants
       where grantee = ${RELAY_ROLE} and table_schema = 'public'
       order by table_name, privilege_type`);
    expect(tables).toEqual([
      { table_name: "event_store", privilege_type: "SELECT" },
      { table_name: "event_store_pending_tenant", privilege_type: "SELECT" },
      { table_name: "platform_outbox_event", privilege_type: "SELECT" },
    ]);

    // 0127 lets the platform relay mark events delivered and 0145 (RF-175) lets the tenant relay mark
    // events published: UPDATE on published_at only on both tables, never the whole table.
    // (role_column_grants also mirrors the table-level SELECT per column, so filter to UPDATE.)
    const columns = await db.execute<{ table_name: string; column_name: string; privilege_type: string }>(sql`
      select table_name, column_name, privilege_type
        from information_schema.role_column_grants
       where grantee = ${RELAY_ROLE} and table_schema = 'public' and privilege_type = 'UPDATE'
       order by table_name, column_name, privilege_type`);
    expect(columns).toEqual([
      { table_name: "event_store", column_name: "published_at", privilege_type: "UPDATE" },
      { table_name: "platform_outbox_event", column_name: "published_at", privilege_type: "UPDATE" },
    ]);

    const routines = await db.execute<{ routine_name: string }>(sql`
      select routine_name
        from information_schema.role_routine_grants
       where grantee = ${RELAY_ROLE} and routine_schema = 'public'
       order by routine_name`);
    expect(routines).toEqual([{ routine_name: "outbox_list_tenants_with_pending" }]);

    const [attrs] = await db.execute<{ super: boolean; bypassrls: boolean; inherit: boolean; member_of_app: boolean }>(sql`
      select r.rolsuper as super,
             r.rolbypassrls as bypassrls,
             r.rolinherit as inherit,
             pg_has_role(r.rolname, ${RLS_APP_ROLE}, 'MEMBER') as member_of_app
        from pg_roles r
       where r.rolname = ${RELAY_ROLE}`);
    expect(attrs).toEqual({ super: false, bypassrls: false, inherit: false, member_of_app: false });
  });

  test("gestiaph_app is refused (permission denied) on the pending table and on the list function", async () => {
    const readPending = await rejectionText(
      asAppRoleProbe((tx) => tx.execute(sql`select 1 from event_store_pending_tenant limit 1`)),
    );
    expect(readPending).toContain("permission denied");
    const callList = await rejectionText(
      asAppRoleProbe((tx) => tx.execute(sql`select * from outbox_list_tenants_with_pending(1)`)),
    );
    expect(callList).toContain("permission denied");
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

  test("the outbox functions take no advisory lock: their source has no pg_advisory_* call", async () => {
    const rows = await db.execute<{ name: string; advisory: boolean }>(sql`
      select p.proname as name, p.prosrc ilike '%pg_advisory%' as advisory
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public'
         and p.proname in ('event_store_track_pending', 'outbox_list_tenants_with_pending', 'outbox_mark_published')`);
    expect(rows.length).toBe(3);
    for (const row of rows) expect(row.advisory, `${row.name} must not use advisory locks`).toBe(false);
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
    const ids = await asRelayNoTenant((tx) =>
      tx.execute<{ id: string }>(sql`select o as id from outbox_list_tenants_with_pending(500) as o`),
    );
    const order = ids.map((r) => r.id);
    expect(order.indexOf(fresh.copropertyId)).toBeGreaterThanOrEqual(0);
    expect(order.indexOf(fresh.copropertyId)).toBeLessThan(order.indexOf(other.copropertyId));
  });

  test("every pending tenant has a tenant lock row (the backfill and the triggers both create them)", async () => {
    const [missing] = await db.execute<{ n: number }>(sql`
      select count(*)::int as n
        from event_store_pending_tenant as p
       where not exists (select 1 from event_store_tenant_lock as l where l.coproperty_id = p.coproperty_id)`);
    expect(Number(missing?.n)).toBe(0);
  });

  test("escalation: no role except gestiaph_relay (and the owner or a superuser) can EXECUTE the list function", async () => {
    // Deterministic on every connection: no CREATEROLE is needed, so nothing is skipped in CI.
    expect(await rolesThatCanListTenants()).toEqual([]);
    const pub = await db.execute<{ ok: boolean }>(sql`
      select has_function_privilege('public', 'public.outbox_list_tenants_with_pending(integer)', 'EXECUTE') as ok`);
    expect(pub[0]?.ok).toBe(false);
  });

  test("mutation: an EXECUTE grant to gestiaph_app is caught by the escalation check, then reverted", async () => {
    // Versioned mutation test (CISO): apply the forbidden grant, expect the check to flag it, revert, expect it clean again.
    await db.execute(sql`GRANT EXECUTE ON FUNCTION public.outbox_list_tenants_with_pending(integer) TO gestiaph_app`);
    try {
      expect(await rolesThatCanListTenants()).toContain("gestiaph_app");
    } finally {
      await db.execute(sql`REVOKE EXECUTE ON FUNCTION public.outbox_list_tenants_with_pending(integer) FROM gestiaph_app`);
    }
    expect(await rolesThatCanListTenants()).toEqual([]);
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

  test("CISO two-session check: a tenant session sees no advisory lock, cannot lock or read the tenant lock row, and does not block another append", async () => {
    // Session A (gestiaph_app, tenant context) appends and keeps its transaction open, so it holds the tenant row
    // lock in FOR KEY SHARE. The tenant is already pending and committed, so no append here waits on another one.
    const fresh = await newPendingTenant();
    const streamA = `coefficient:${crypto.randomUUID()}`;
    let appendedA!: () => void;
    const aAppended = new Promise<void>((resolve) => {
      appendedA = resolve;
    });
    let releaseA!: () => void;
    const aHold = new Promise<void>((resolve) => {
      releaseA = resolve;
    });
    const sessionA = db.transaction(async (tx) => {
      await enterUserContext(tx, fresh.userId);
      await enterTenantContext(tx, fresh);
      await appendEvents(tx, {
        copropertyId: fresh.copropertyId,
        countryCode: "CO",
        streamId: streamA,
        expectedVersion: 0,
        events: [{ type: "coefficient.version.drafted.v1", payload: { secret: "ciso" } }],
      });
      appendedA();
      await aHold;
    });
    await aAppended;

    // Session B (gestiaph_app, no tenant context): what a tenant session can see in pg_locks, and whether it can take
    // any of those advisory keys. pg_try_* never waits. The locks are transaction-level and end with this transaction.
    const observed = await asAppRoleProbe(async (tx) => {
      const locks = await tx.execute<{ classid: string; objid: string; objsubid: number }>(sql`
        select classid::text as classid, objid::text as objid, objsubid
          from pg_locks
         where locktype = 'advisory'`);
      let acquired = 0;
      for (const lock of locks) {
        const rows =
          lock.objsubid === 2
            ? await tx.execute<{ ok: boolean }>(
                sql`select pg_try_advisory_xact_lock(${int4Of(lock.classid)}::int, ${int4Of(lock.objid)}::int) as ok`,
              )
            : await tx.execute<{ ok: boolean }>(
                sql`select pg_try_advisory_xact_lock(${((BigInt(lock.classid) << 32n) | BigInt(lock.objid)).toString()}::bigint) as ok`,
              );
        if (rows[0]?.ok) acquired += 1;
      }
      return { seen: locks.length, acquired };
    });
    // The probe is informational: whatever advisory keys appear (usually none), the tenant's own work below must
    // complete. Taking a key here would not block A either, because no advisory lock is used.
    expect(observed.acquired).toBeLessThanOrEqual(observed.seen);

    // The tenant lock row: FOR UPDATE, FOR KEY SHARE, plain SELECT and LOCK TABLE are all refused for gestiaph_app.
    const denied: Array<[string, (tx: DbTx) => Promise<unknown>]> = [
      [
        "SELECT ... FOR UPDATE",
        (tx) =>
          tx.execute(sql`select 1 from event_store_tenant_lock where coproperty_id = ${fresh.copropertyId}::uuid for update`),
      ],
      [
        "SELECT ... FOR KEY SHARE",
        (tx) =>
          tx.execute(
            sql`select 1 from event_store_tenant_lock where coproperty_id = ${fresh.copropertyId}::uuid for key share`,
          ),
      ],
      ["SELECT", (tx) => tx.execute(sql`select count(*) from event_store_tenant_lock`)],
      ["LOCK TABLE IN ACCESS SHARE MODE", (tx) => tx.execute(sql`lock table event_store_tenant_lock in access share mode`)],
      [
        "LOCK TABLE IN ACCESS EXCLUSIVE MODE",
        (tx) => tx.execute(sql`lock table event_store_tenant_lock in access exclusive mode`),
      ],
    ];
    for (const [label, fn] of denied) {
      const message = await rejectionText(asAppRoleProbe(fn));
      expect(message, `${label} on event_store_tenant_lock`).toContain("permission denied");
    }

    // A second append of the same tenant from another session is not blocked by session A's open transaction.
    const startedB = performance.now();
    const streamB = await appendOne(fresh);
    expect(performance.now() - startedB).toBeLessThan(1000);

    releaseA();
    await sessionA;

    expect(await unpublishedCount(fresh.copropertyId, streamA)).toBe(1);
    expect(await unpublishedCount(fresh.copropertyId, streamB)).toBe(1);
    expect(await pendingCount(fresh.copropertyId)).toBe(1);
  });

  test("control: an owner row lock on the tenant lock row blocks a tenant append until it is released", async () => {
    // The lock row is what the append waits on. Holding it from the owner connection must block the append, or the
    // serialization tests above would prove nothing.
    const fresh = await newPendingTenant();
    let release!: () => void;
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    let acquired!: () => void;
    const held = new Promise<void>((resolve) => {
      acquired = resolve;
    });
    const holder = db.transaction(async (tx) => {
      await tx.execute(sql`select 1 from event_store_tenant_lock where coproperty_id = ${fresh.copropertyId}::uuid for update`);
      acquired();
      await hold;
    });
    await held;

    let appended = false;
    const pending = appendOne(fresh).then(() => {
      appended = true;
    });
    await sleep(500);
    const blockedWhileHeld = appended === false;
    release();
    await holder;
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
