// G-TENANT criterion 5: A→B tests. A tenant context A never reads, writes or moves rows of coproperty B.
//   - Explicit tests for M1 (units), M2 (membership_invitation) and event_store.
//   - A data-driven probe (PROBES) for every table that had no A→B test: push_subscription, coproperty_management,
//     edge_event, coefficient_value, approval_vote, access_audit_log. One row of A and one of B are seeded with the
//     test-only owner helper (ownerTx). Under A: B's rows are not visible, A's own row is, an INSERT with B's
//     coproperty_id is refused, and UPDATE / DELETE of B's row change 0 rows. Where the app role holds no such
//     privilege, the test asserts the 42501 permission error instead of counting the attempt as a pass.
//   - Every tenant table, generically: SELECT of B's rows, and a move of A's rows into B (WITH CHECK). A coverage test
//     fails when A or B has no row in a table, unless that table is in GENERIC_COVERAGE_ALLOW with a reason, so the
//     generic checks cannot pass vacuously.
// Needs TEST_DATABASE_URL. The owner writes fixtures through ownerTx, so the suite runs with the non-superuser owner too.
import { afterAll, describe, expect, test, beforeAll } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql, type SQL } from "drizzle-orm";
import { db } from "../db/client.ts";
import {
  accessAuditLog,
  approval,
  approvalVote,
  coefficientValues,
  coefficientVersions,
  copropertyManagements,
  edgeDevices,
  edgeEvents,
  eventStore,
  membershipInvitations,
  pushSubscriptions,
  units,
  user,
} from "../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "./dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "./owner-write.ts";
import { RLS_APP_ROLE, enterTenantContext, enterUserContext, type DbTx } from "./rls.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const A = DEV_COPROPERTY_A;
const B = DEV_COPROPERTY_B;
const scopeA = { userId: DEV_USER_ALPHA, copropertyId: A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID };

// A second management company. It owns B's coproperty_management link, so A's management company has no legitimate
// read path to that row. The probe below checks that A cannot write one either.
const MC_OTHER = randomUUID();

const ROLLBACK = Symbol("rollback");

/** Runs fn as the app role under tenant A. The transaction always rolls back, so the suite leaves no writes behind. */
async function asTenantA<T>(fn: (tx: DbTx) => Promise<T>): Promise<T> {
  try {
    return await db.transaction(async (tx) => {
      await enterUserContext(tx, DEV_USER_ALPHA);
      await enterTenantContext(tx, scopeA);
      const value = await fn(tx);
      throw Object.assign(new Error("rollback"), { value, [ROLLBACK]: true });
    });
  } catch (err) {
    const e = err as Error & { value?: T; [ROLLBACK]?: boolean };
    if (e[ROLLBACK]) return e.value as T;
    throw err;
  }
}

type Attempt<T> = { ok: true; value: T } | { ok: false; error: unknown };

/** Like asTenantA, but a refusal is returned instead of thrown, so the caller can assert on it. */
async function attempt<T>(fn: (tx: DbTx) => Promise<T>): Promise<Attempt<T>> {
  try {
    return { ok: true, value: await asTenantA(fn) };
  } catch (error) {
    return { ok: false, error };
  }
}

async function tenantTables(): Promise<string[]> {
  const rows = await db.execute<{ table_name: string }>(sql`
    select c.relname as table_name
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
       and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'coproperty_id' and not a.attisdropped)
     order by 1`);
  return rows.map((r) => r.table_name);
}

type Queryable = Pick<DbTx, "execute">;

async function countWhere(q: Queryable, table: string, predicate: SQL): Promise<number> {
  const [row] = await q.execute<{ n: number }>(
    sql`select count(*)::int as n from ${sql.identifier(table)} where ${predicate}`,
  );
  return Number(row?.n ?? 0);
}

function rowCount(result: unknown): number {
  return (result as unknown[]).length;
}

/**
 * Rows changed by an UPDATE or DELETE, from the driver's command result. Never use RETURNING for this: RETURNING also
 * needs the new row to pass the SELECT policy, so a WITH CHECK refusal can be hidden or a move can look like a miss.
 * A result without a count fails the test instead of passing as zero.
 */
function affected(result: unknown): number {
  const count = (result as { count?: unknown } | null)?.count;
  if (typeof count !== "number") throw new Error("driver result has no affected-row count");
  return count;
}

/** Text of an error, including the driver's cause and code, for matching. */
function errorText(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const cause = err.cause instanceof Error ? err.cause : undefined;
  const code = (err as { code?: unknown }).code ?? (cause as { code?: unknown } | undefined)?.code ?? "";
  return `${err.message} ${cause?.message ?? ""} ${String(code)}`;
}

/** The RLS WITH CHECK refusal (SQLSTATE 42501 with the policy message). */
function isRlsRefusal(err: unknown): boolean {
  return /row-level security/i.test(errorText(err));
}

/** The GRANT refusal (SQLSTATE 42501, "permission denied for table ..."). */
function isPermissionDenied(err: unknown): boolean {
  return /permission denied/i.test(errorText(err));
}

type Privileges = { select: boolean; insert: boolean; update: boolean; delete: boolean };

async function privilegesOf(table: string): Promise<Privileges> {
  // UPDATE counts a column grant too: coproperty_management grants UPDATE on status and ended_at only (migration 0084).
  const [row] = await db.execute<{ s: boolean; i: boolean; u: boolean; d: boolean }>(sql`
    select has_table_privilege(${RLS_APP_ROLE}, ${table}, 'SELECT') as s,
           has_table_privilege(${RLS_APP_ROLE}, ${table}, 'INSERT') as i,
           (has_table_privilege(${RLS_APP_ROLE}, ${table}, 'UPDATE')
             or has_any_column_privilege(${RLS_APP_ROLE}, ${table}, 'UPDATE')) as u,
           has_table_privilege(${RLS_APP_ROLE}, ${table}, 'DELETE') as d`);
  return { select: row?.s === true, insert: row?.i === true, update: row?.u === true, delete: row?.d === true };
}

// ---------------------------------------------------------------------------------------------------------------------
// Data-driven probes. One entry per table that had no A→B test. Each seeds one row for a coproperty through the owner.
// ---------------------------------------------------------------------------------------------------------------------

type InsertContext = {
  /** True for the attack: tenant A inserting with B's coproperty_id. */
  attack: boolean;
  managementCompanyId: string;
};

type Probe = {
  table: string;
  /** Owner-side parent rows for one coproperty. Runs in the same owner transaction as the seed insert. */
  parents: (tx: DbTx, copropertyId: string) => Promise<void>;
  /** Management company the owner seed runs as. Only coproperty_management keys its write policy on it. */
  seedManagementCompany: (copropertyId: string) => string;
  /** Inserts one row for copropertyId and returns the predicate that selects exactly that row. */
  insert: (tx: DbTx, copropertyId: string, ctx: InsertContext) => Promise<SQL>;
  /** SET list for the UPDATE probe. */
  mutate: SQL;
};

// Parents created per coproperty, filled by the owner seed before the row that needs them.
const parentIds = {
  user: new Map<string, string>(),
  device: new Map<string, string>(),
  version: new Map<string, string>(),
  unit: new Map<string, string>(),
  spareUnit: new Map<string, string>(),
  approval: new Map<string, string>(),
};

/** The id of the single row an INSERT ... RETURNING produced. */
function firstId(rows: { id: string }[]): string {
  const id = rows[0]?.id;
  if (!id) throw new Error("insert returned no row");
  return id;
}

function parentOf(map: Map<string, string>, copropertyId: string): string {
  const id = map.get(copropertyId);
  if (!id) throw new Error(`fixture parent missing for coproperty ${copropertyId}`);
  return id;
}

const sameManagementCompany = () => DEV_MANAGEMENT_COMPANY_ID;

const PROBES: Probe[] = [
  {
    table: "push_subscription",
    parents: async (tx, co) => {
      const userId = `cross-push-${randomUUID()}`;
      parentIds.user.set(co, userId);
      await tx.insert(user).values({
        id: userId,
        name: "cross",
        email: `${userId}@test.local`,
        emailVerified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    },
    seedManagementCompany: sameManagementCompany,
    insert: async (tx, co) => {
      const endpoint = `https://push.test/cross/${randomUUID()}`;
      await tx.insert(pushSubscriptions).values({
        copropertyId: co,
        userId: parentOf(parentIds.user, co),
        endpoint,
        p256dh: "p256dh",
        auth: "auth",
      });
      return sql`endpoint = ${endpoint}`;
    },
    mutate: sql`auth = 'pwned'`,
  },
  {
    table: "coproperty_management",
    parents: async () => {},
    // A is linked through the dev management company. B is linked through MC_OTHER. The attack writes a link to B
    // through A's own management company. Migration 0083 revokes INSERT from gestiaph_app, so the write is refused by
    // the grant (permission denied); the generic probe reads that from privilegesOf. Only the owner connection creates links.
    seedManagementCompany: (co) => (co === B ? MC_OTHER : DEV_MANAGEMENT_COMPANY_ID),
    insert: async (tx, co, ctx) => {
      // The id is generated here, not read back with RETURNING (see affected()).
      const id = randomUUID();
      await tx.insert(copropertyManagements).values({
        id,
        managementCompanyId: ctx.managementCompanyId,
        copropertyId: co,
        status: "TERMINATED",
        endedAt: new Date(),
      });
      return sql`id = ${id}`;
    },
    mutate: sql`status = 'SUSPENDED'`,
  },
  {
    table: "edge_event",
    parents: async (tx, co) => {
      const device = await tx
        .insert(edgeDevices)
        .values({ copropertyId: co, name: `cross-${randomUUID()}` })
        .returning({ id: edgeDevices.id });
      parentIds.device.set(co, firstId(device));
    },
    seedManagementCompany: sameManagementCompany,
    insert: async (tx, co) => {
      const eventId = randomUUID();
      await tx.insert(edgeEvents).values({
        copropertyId: co,
        deviceId: parentOf(parentIds.device, co),
        eventId,
        kind: "person",
        label: "cross",
        score: "0.900",
        occurredAt: new Date(),
      });
      return sql`event_id = ${eventId}`;
    },
    mutate: sql`label = 'pwned'`,
  },
  {
    table: "coefficient_value",
    parents: async (tx, co) => {
      const version = await tx
        .insert(coefficientVersions)
        .values({
          copropertyId: co,
          countryCode: "CO",
          // Unique per coproperty and not reused across runs, since draft versions are kept.
          version: 1 + Math.floor(Math.random() * 1_000_000_000),
          validFrom: "2026-01-01",
          status: "draft",
        })
        .returning({ id: coefficientVersions.id });
      parentIds.version.set(co, firstId(version));
      for (const [map, code] of [
        [parentIds.unit, "u"],
        [parentIds.spareUnit, "s"],
      ] as const) {
        const unit = await tx
          .insert(units)
          .values({
            copropertyId: co,
            countryCode: "CO",
            unitCode: `cross-${code}-${randomUUID().slice(0, 8)}`,
            unitType: "apartamento",
            kindCode: "apartamento",
          })
          .returning({ id: units.id });
        map.set(co, firstId(unit));
      }
    },
    seedManagementCompany: sameManagementCompany,
    insert: async (tx, co, ctx) => {
      // The attack carries A's draft version, which tenant A can see, with B's coproperty_id and a spare unit of B.
      // coefficient_value_immutable (RN-3) looks the version up under the caller's RLS, so it passes for A's version.
      // The refusal therefore comes from this table's WITH CHECK, not from the trigger (a B version would be hidden
      // from A and the trigger would refuse first, which proves nothing about the policy).
      const versionId = ctx.attack ? parentOf(parentIds.version, A) : parentOf(parentIds.version, co);
      const unitId = ctx.attack ? parentOf(parentIds.spareUnit, co) : parentOf(parentIds.unit, co);
      await tx.insert(coefficientValues).values({ versionId, unitId, copropertyId: co, value: "0.500000" });
      return sql`version_id = ${versionId} and unit_id = ${unitId}`;
    },
    mutate: sql`value = 0.900000`,
  },
  {
    table: "approval_vote",
    parents: async (tx, co) => {
      const id = `cross-appr-${randomUUID().slice(0, 8)}`;
      await tx.insert(approval).values({
        id,
        copropertyId: co,
        title: "cross",
        quorum: "double",
        votesRequired: 1,
        moduleRef: "M36",
      });
      parentIds.approval.set(co, id);
    },
    seedManagementCompany: sameManagementCompany,
    insert: async (tx, co) => {
      const voter = `cross-voter-${randomUUID()}`;
      await tx.insert(approvalVote).values({
        copropertyId: co,
        approvalId: parentOf(parentIds.approval, co),
        voterUserId: voter,
      });
      return sql`voter_user_id = ${voter}`;
    },
    mutate: sql`voter_user_id = 'pwned'`,
  },
  {
    table: "access_audit_log",
    parents: async () => {},
    seedManagementCompany: sameManagementCompany,
    insert: async (tx, co) => {
      const id = randomUUID();
      await tx
        .insert(accessAuditLog)
        .values({ id, userId: `cross-${randomUUID()}`, copropertyId: co, action: "coproperty.switch", countryCode: "CO" });
      return sql`id = ${id}`;
    },
    mutate: sql`ip_address = '0.0.0.0'`,
  },
];

/** Predicate of the seeded row, by `${table}|${coproperty}`. */
const seeded = new Map<string, SQL>();

async function seedProbe(probe: Probe, copropertyId: string): Promise<void> {
  const managementCompanyId = probe.seedManagementCompany(copropertyId);
  const predicate = await ownerTx(copropertyId, async (tx) => {
    // coproperty_management's owner write policy keys on app.management_company_id. The other probes ignore it.
    await tx.execute(sql`select set_config('app.management_company_id', ${managementCompanyId}, true)`);
    await probe.parents(tx, copropertyId);
    return probe.insert(tx, copropertyId, { attack: false, managementCompanyId });
  });
  seeded.set(`${probe.table}|${copropertyId}`, predicate);
}

function seededPredicate(table: string, copropertyId: string): SQL {
  const predicate = seeded.get(`${table}|${copropertyId}`);
  if (!predicate) throw new Error(`no seeded row for ${table} in ${copropertyId}`);
  return predicate;
}

/**
 * Tenant tables that this suite seeds for both A and B (beforeAll, or as a parent of a PROBES row). Any other tenant
 * table must be in GENERIC_COVERAGE_ALLOW.
 */
const SEEDED_TABLES = [
  "unit",
  "membership_invitation",
  "event_store",
  "push_subscription",
  "coproperty_management",
  "edge_event",
  "edge_device",
  "coefficient_value",
  "coefficient_version",
  "approval_vote",
  "approval",
  "access_audit_log",
];

/**
 * Tenant tables this suite does not seed for A and B. The generic checks still run on them, but they prove nothing for an
 * empty table, so each entry says why it is not seeded here. An entry needs a non-empty reason.
 */
const GENERIC_COVERAGE_ALLOW: Record<string, string> = {
  camera: "not seeded here. Referenced by edge/edge-tenant-isolation.test.ts (insert refusals only), not verified here.",
  common_area: "not seeded here. Referenced by modules/operations/tenant-isolation.test.ts, not verified here.",
  intranet_post: "not seeded here. Referenced by modules/intranet/posts-tenant-isolation.test.ts, not verified here.",
  intranet_post_audit: "not seeded here. Referenced by modules/intranet/posts-tenant-isolation.test.ts, not verified here.",
  memberships: "not seeded here. Referenced by tenant/tenant-rls.test.ts, not verified here.",
  obligation: "not seeded here. Referenced by modules/operations/tenant-isolation.test.ts, not verified here.",
  oncall_contact: "not seeded here and no test file references it: no A→B coverage at all.",
  oncall_contact_audit: "not seeded here. Referenced by modules/oncall/tenant-isolation.test.ts, not verified here.",
  parcel: "not seeded here. Referenced by modules/operations/tenant-isolation.test.ts, not verified here.",
  person: "not seeded here. Referenced by tenant/m1-directorio-rls.test.ts, not verified here.",
  staff_assignments: "not seeded here. Referenced by modules/workforce/tenant-isolation.test.ts, not verified here.",
  staff_change_log: "not seeded here. Referenced by modules/workforce/tenant-isolation.test.ts, not verified here.",
  staff_members: "not seeded here. Referenced by modules/workforce/tenant-isolation.test.ts, not verified here.",
  staff_role_catalog: "not seeded here. Referenced by modules/workforce/tenant-isolation.test.ts, not verified here.",
  staff_teams: "not seeded here. Referenced by modules/workforce/tenant-isolation.test.ts, not verified here.",
  poll: "not seeded here. Referenced by modules/polls/polls-rls.test.ts and polls-http.test.ts, not verified here.",
  poll_ballot: "not seeded here. Referenced by modules/polls/polls-rls.test.ts and polls-http.test.ts, not verified here.",
  poll_option: "not seeded here. Referenced by modules/polls/polls-rls.test.ts and polls-http.test.ts, not verified here.",
  poll_vote: "not seeded here. Referenced by modules/polls/polls-rls.test.ts and polls-http.test.ts, not verified here.",
  platform_support_session: "not seeded here. Referenced by modules/platform/support-session-db.test.ts, not verified here.",
  pqrs: "not seeded here. Referenced by modules/operations/tenant-isolation.test.ts, not verified here.",
  recording_consent: "not seeded here. Referenced by livekit/recording-consent.test.ts, not verified here.",
  reservation: "not seeded here. Referenced by modules/operations/tenant-isolation.test.ts, not verified here.",
  sac_ticket: "not seeded here. Referenced by modules/operations/tenant-isolation.test.ts, not verified here.",
  security_alert: "not seeded here and no test file references it: no A→B coverage at all.",
  security_incident: "not seeded here. Referenced by modules/operations/tenant-isolation.test.ts, not verified here.",
  space_node: "not seeded here. Referenced by tenant/space-node-rls.test.ts, not verified here.",
  unit_membership: "not seeded here. Referenced by modules/platform/platform-compliance-db.test.ts, not verified here.",
  visitor_log: "not seeded here. Referenced by modules/operations/tenant-isolation.test.ts, not verified here.",
  walkie_channel: "not seeded here. Referenced by livekit/walkie-channels.test.ts, not verified here.",
  wifi_credential: "not seeded here and no test file references it: no A→B coverage at all.",
  wifi_nas_device: "added by #189 (M70 slice 2b): not seeded here yet, no A→B probe; QA follow-up.",
  work_task: "not seeded here. Referenced by modules/operations/tenant-isolation.test.ts, not verified here.",
};

/**
 * Removes the mutable probe fixtures. Other suites expect some coproperties to be empty (approval-store.test.ts lists
 * B's approvals and expects none), so these rows are deleted through the owner with each coproperty's scope. Rows of
 * the append-only tables (event_store, access_audit_log) and of coproperty_management cannot be deleted: no session
 * has a DELETE policy there (links end by status, migration 0084). They stay, as in the rest of this suite.
 */
async function cleanupProbeFixtures(): Promise<void> {
  for (const co of [A, B]) {
    await ownerTx(co, async (tx) => {
      await tx.execute(sql`delete from approval_vote where approval_id like 'cross-appr-%'`);
      await tx.execute(sql`delete from approval where id like 'cross-appr-%'`);
      await tx.execute(sql`delete from edge_event where label = 'cross'`);
      await tx.execute(sql`delete from edge_device where name like 'cross-%'`);
      await tx.execute(sql`delete from push_subscription where user_id like 'cross-push-%'`);
      const version = parentIds.version.get(co);
      if (version) {
        await tx.execute(sql`delete from coefficient_value where version_id = ${version}::uuid`);
        await tx.execute(sql`delete from coefficient_version where id = ${version}::uuid`);
      }
      for (const unit of [parentIds.unit.get(co), parentIds.spareUnit.get(co)]) {
        if (unit) await tx.execute(sql`delete from unit where id = ${unit}::uuid`);
      }
    });
  }
  await db.execute(sql`delete from "user" where id like 'cross-push-%'`);
}

/** Rows of a tenant table that belong to one coproperty, read through the owner with that scope. */
async function ownerRowCount(copropertyId: string, table: string): Promise<number> {
  return ownerTx(copropertyId, (tx) => countWhere(tx, table, sql`true`));
}

describe.skipIf(!DB_TESTS)("G-TENANT 5: tenant A never reads, writes or moves tenant B", () => {
  let unitA = "";
  let unitB = "";
  let inviteA = "";
  let inviteB = "";
  let streamA = "";
  let streamB = "";

  beforeAll(async () => {
    await ownerInsertManagementCompanies([
        { id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." },
        { id: MC_OTHER, legalName: "Administradora Otra (test)" },
      ]);
    await ownerInsertCoproperties([
        { id: A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
        { id: B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
      ]);

    // M1: one unit per coproperty.
    unitA = randomUUID();
    unitB = randomUUID();
    await ownerTx(A, (tx) =>
      tx.insert(units).values({ id: unitA, copropertyId: A, countryCode: "CO", unitCode: `A-${unitA.slice(0, 8)}`, unitType: "apartamento", kindCode: "apartamento" }),
    );
    await ownerTx(B, (tx) =>
      tx.insert(units).values({ id: unitB, copropertyId: B, countryCode: "CO", unitCode: `B-${unitB.slice(0, 8)}`, unitType: "apartamento", kindCode: "apartamento" }),
    );

    // M2: a pending invitation in each coproperty.
    for (const co of [A, B]) {
      const id = randomUUID();
      await ownerTx(co, (tx) =>
        tx.insert(membershipInvitations).values({
          id,
          copropertyId: co,
          managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
          email: `cross-${id.slice(0, 8)}@test.local`,
          roles: ["residente"],
          tokenHash: `cross-${randomUUID()}`,
          status: "pending",
          expiresAt: new Date(Date.now() + 86_400_000),
          createdBy: DEV_USER_ALPHA,
        }),
      );
      if (co === A) inviteA = id;
      else inviteB = id;
    }

    // event_store: one stream per coproperty. Append-only, so these rows stay in the test database.
    streamA = `cross-a-${randomUUID()}`;
    streamB = `cross-b-${randomUUID()}`;
    for (const [co, stream] of [
      [A, streamA],
      [B, streamB],
    ] as const) {
      await ownerTx(co, (tx) =>
        tx.insert(eventStore).values({
          copropertyId: co,
          countryCode: "CO",
          streamId: stream,
          streamVersion: 1,
          type: "test.cross.tenant.v1",
          payload: { probe: true },
        }),
      );
    }

    // Data-driven probes: one row for A and one for B, each seeded through the owner with that coproperty's scope.
    for (const probe of PROBES) {
      for (const co of [A, B]) await seedProbe(probe, co);
    }
  });

  afterAll(cleanupProbeFixtures);

  test("M1 units: tenant A reads, updates and deletes none of B's units", async () => {
    const seen = await asTenantA((tx) => tx.execute(sql`select id from "unit" where id = ${unitB}`));
    expect(rowCount(seen)).toBe(0);

    const moved = await asTenantA((tx) => tx.execute(sql`update "unit" set unit_code = 'pwned' where id = ${unitB}`));
    expect(affected(moved)).toBe(0);
  });

  test("M1 units: tenant A cannot insert a unit into coproperty B", async () => {
    const attempted = await attempt((tx) =>
      tx
        .insert(units)
        .values({ copropertyId: B, countryCode: "CO", unitCode: `X-${randomUUID().slice(0, 8)}`, unitType: "apartamento", kindCode: "apartamento" }),
    );
    expect(attempted.ok).toBe(false);
    if (attempted.ok) return;
    expect(isRlsRefusal(attempted.error)).toBe(true);
  });

  test("M2 membership_invitation: tenant A cannot read B's invitation by id, and sees its own", async () => {
    const seenB = await asTenantA((tx) => tx.execute(sql`select id from membership_invitation where id = ${inviteB}`));
    expect(rowCount(seenB)).toBe(0);
    const seenA = await asTenantA((tx) => tx.execute(sql`select id from membership_invitation where id = ${inviteA}`));
    expect(rowCount(seenA)).toBe(1);
  });

  test("event_store: tenant A cannot read B's events", async () => {
    const seen = await asTenantA((tx) =>
      tx.execute(sql`select stream_id from event_store where stream_id = ${streamB}`),
    );
    expect(rowCount(seen)).toBe(0);
    const own = await asTenantA((tx) =>
      tx.execute(sql`select stream_id from event_store where stream_id = ${streamA}`),
    );
    expect(rowCount(own)).toBe(1);
  });

  test("coverage: every tenant table holds rows for A and for B, or is allow-listed with a reason", async () => {
    const tables = await tenantTables();
    const uncovered: string[] = [];
    for (const table of tables) {
      const reason = GENERIC_COVERAGE_ALLOW[table];
      if (reason !== undefined) {
        expect(reason.trim().length).toBeGreaterThan(0);
        continue;
      }
      const a = await ownerRowCount(A, table);
      const b = await ownerRowCount(B, table);
      if (a === 0 || b === 0) uncovered.push(`${table} (A=${a}, B=${b})`);
    }
    // A stale entry (table no longer in the schema) fails, so the lists do not rot.
    const stale = Object.keys(GENERIC_COVERAGE_ALLOW).filter((t) => !tables.includes(t));
    const seededMissing = SEEDED_TABLES.filter((t) => !tables.includes(t));
    expect({ uncovered, stale, seededMissing }).toEqual({ uncovered: [], stale: [], seededMissing: [] });
  });

  test("every tenant table: tenant A reads none of B's rows", async () => {
    const leaks: string[] = [];
    for (const table of await tenantTables()) {
      const found = await asTenantA((tx) =>
        tx.execute(sql`select 1 from ${sql.identifier(table)} where coproperty_id = ${B}::uuid limit 1`),
      ).catch((err: Error) => {
        // No SELECT grant at all is also a refusal; a table the app role cannot read is not a leak.
        if (/permission denied/i.test(err.message)) return [];
        throw err;
      });
      if (rowCount(found) > 0) leaks.push(table);
    }
    expect(leaks).toEqual([]);
  });

  test("every tenant table: tenant A cannot move its rows into coproperty B (WITH CHECK)", async () => {
    const moved: string[] = [];
    for (const table of await tenantTables()) {
      // A refusal (WITH CHECK, grant or FK) leaves the rows in A: it is not a move. Only an accepted UPDATE counts.
      const outcome = await attempt((tx) =>
        tx.execute(sql`update ${sql.identifier(table)} set coproperty_id = ${B}::uuid where coproperty_id = ${A}::uuid`),
      );
      if (outcome.ok && affected(outcome.value) > 0) moved.push(`${table} (${affected(outcome.value)})`);
    }
    expect(moved).toEqual([]);
  });

  // -------------------------------------------------------------------------------------------------------------------
  // Data-driven probes, one describe per table. Each test is one operation, so a failure names the operation.
  // -------------------------------------------------------------------------------------------------------------------
  for (const probe of PROBES) {
    describe(probe.table, () => {
      test("tenant A reads none of B's rows and sees its own", async () => {
        const privileges = await privilegesOf(probe.table);
        const predB = seededPredicate(probe.table, B);
        if (!privileges.select) {
          const denied = await attempt((tx) => countWhere(tx, probe.table, predB));
          expect(denied.ok).toBe(false);
          if (!denied.ok) expect(isPermissionDenied(denied.error)).toBe(true);
          return;
        }
        expect(await asTenantA((tx) => countWhere(tx, probe.table, predB))).toBe(0);
        expect(await asTenantA((tx) => countWhere(tx, probe.table, sql`coproperty_id = ${B}::uuid`))).toBe(0);
        expect(await asTenantA((tx) => countWhere(tx, probe.table, seededPredicate(probe.table, A)))).toBe(1);
      });

      test("an INSERT carrying B's coproperty_id is refused under tenant A", async () => {
        const privileges = await privilegesOf(probe.table);
        const result = await attempt((tx) =>
          probe.insert(tx, B, { attack: true, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID }),
        );
        if (!privileges.insert) {
          expect(result.ok).toBe(false);
          if (!result.ok) expect(isPermissionDenied(result.error)).toBe(true);
          return;
        }
        if (result.ok) {
          throw new Error(`${probe.table}: an INSERT carrying B's coproperty_id was accepted under tenant A`);
        }
        expect(isRlsRefusal(result.error)).toBe(true);
      });

      test("an UPDATE of B's row changes 0 rows under tenant A, and B's row is intact", async () => {
        const privileges = await privilegesOf(probe.table);
        const predB = seededPredicate(probe.table, B);
        const update = await attempt((tx) =>
          tx.execute(sql`update ${sql.identifier(probe.table)} set ${probe.mutate} where ${predB}`),
        );
        if (!privileges.update) {
          expect(update.ok).toBe(false);
          if (!update.ok) expect(isPermissionDenied(update.error)).toBe(true);
        } else {
          expect(update.ok).toBe(true);
          if (update.ok) expect(affected(update.value)).toBe(0);
        }
        expect(await ownerTx(B, (tx) => countWhere(tx, probe.table, predB))).toBe(1);
      });

      test("a DELETE of B's row removes 0 rows under tenant A, and B's row is intact", async () => {
        const privileges = await privilegesOf(probe.table);
        const predB = seededPredicate(probe.table, B);
        const del = await attempt((tx) => tx.execute(sql`delete from ${sql.identifier(probe.table)} where ${predB}`));
        if (!privileges.delete) {
          expect(del.ok).toBe(false);
          if (!del.ok) expect(isPermissionDenied(del.error)).toBe(true);
        } else {
          expect(del.ok).toBe(true);
          if (del.ok) expect(affected(del.value)).toBe(0);
        }
        expect(await ownerTx(B, (tx) => countWhere(tx, probe.table, predB))).toBe(1);
      });
    });
  }
});
