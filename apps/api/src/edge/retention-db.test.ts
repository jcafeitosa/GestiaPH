// RF-179 (#451) on Postgres (migration 0146): edge media retention purge clears snapshot_ref
// and plate_hash past the retention (default 30 days) and nothing else; the guard trigger
// refuses media writes outside the purge; retention bounds and the tenant GUC are enforced in
// the function; and cert fingerprints are unique per copropiedad, never globally.
// Runs only when TEST_DATABASE_URL is set.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { enterOwnerTenantScope, withTenantContext } from "../tenant/rls.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../tenant/owner-write.ts";
import type { TenantContext } from "../tenant/types.ts";
import { ingestEdgeEvent } from "./event-ingest.ts";
import { purgeExpiredEdgeMedia } from "./retention.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const D = 24 * 60 * 60 * 1000;

const MC = "cccccccc-cccc-4ccc-8ccc-cccccccccce2";
const COP_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaac2";
const COP_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbc2";
const DEV_A = "a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a2";
const DEV_B = "b1b1b1b1-b1b1-4b1b-8b1b-b1b1b1b1b1b2";
const EVT_OLD = "e2e2e2e2-e2e2-42e2-82e2-e2e2e2e2e2e2";
const EVT_NEW = "e3e3e3e3-e3e3-43e3-83e3-e3e3e3e3e3e3";
const EVT_B_OLD = "e4e4e4e4-e4e4-44e4-84e4-e4e4e4e4e4e4";
const FP = "aa:bb:cc:dd:ee:ff:00:11:22:33:44:55:66:77:88:99:aa:bb:cc:dd:ee:ff:00:11:22:33:44:55:66:77:88:99";

function ctx(copropertyId: string): TenantContext {
  return { userId: "u-edge-retention", managementCompanyId: MC, copropertyId, roles: ["porteria"] } as unknown as TenantContext;
}

function body(eventId: string, deviceId: string, copropertyId: string, daysAgo: number) {
  const at = new Date(Date.now() - daysAgo * D).toISOString();
  return {
    schema: "gp.edge.event.v1",
    event_id: eventId,
    device_id: deviceId,
    coproperty_id: copropertyId,
    camera_key: "porteria-1",
    zone_key: null,
    kind: "lpr",
    label: "vehicle",
    score: 0.9,
    plate_hash: "hmac-plate-1",
    snapshot_ref: "snap/retention.jpg",
    clip_ref: null,
    occurred_at: at,
    sent_at: at,
  };
}

/** Drizzle wraps the Postgres error as `cause`; assert over message + cause (motivo test pattern). */
async function expectError(run: () => unknown, pattern: RegExp) {
  const err = await Promise.resolve()
    .then(() => run())
    .then(
      () => null,
      (e: unknown) => e,
    );
  expect(err).not.toBeNull();
  expect(`${String(err)} ${String((err as Error).cause ?? "")}`).toMatch(pattern);
}

async function storedMedia(eventId: string, copropertyId: string) {
  const rows = await withTenantContext(ctx(copropertyId), (tx) =>
    tx.execute(sql`select snapshot_ref, plate_hash from edge_event where event_id = ${eventId}`),
  );
  return (rows as unknown as Array<{ snapshot_ref: string | null; plate_hash: string | null }>)[0];
}

describe.skipIf(!DB_TESTS)("edge media retention purge (Postgres, migration 0146)", () => {
  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: MC, legalName: "Edge retention MC" });
    await ownerInsertCoproperties([
      { id: COP_A, managementCompanyId: MC, displayName: "Retention A", countryCode: "CO" },
      { id: COP_B, managementCompanyId: MC, displayName: "Retention B", countryCode: "CO" },
    ]);
    await db.transaction(async (tx) => {
      await enterOwnerTenantScope(tx, COP_A);
      await tx.execute(sql`insert into edge_device (id, coproperty_id, name, status) values (${DEV_A}, ${COP_A}, 'retention-a', 'enrolled')`);
    });
    await db.transaction(async (tx) => {
      await enterOwnerTenantScope(tx, COP_B);
      await tx.execute(sql`insert into edge_device (id, coproperty_id, name, status) values (${DEV_B}, ${COP_B}, 'retention-b', 'enrolled')`);
    });
  });

  // FORCE RLS: deletes must run inside each tenant scope (ownerTx), or they see no rows.
  beforeEach(async () => {
    for (const cop of [COP_A, COP_B]) {
      await ownerTx(cop, (tx) => tx.execute(sql`delete from edge_event where coproperty_id = ${cop}`));
    }
  });

  afterAll(async () => {
    for (const cop of [COP_A, COP_B]) {
      await ownerTx(cop, async (tx) => {
        await tx.execute(sql`delete from edge_event where coproperty_id = ${cop}`);
        await tx.execute(sql`delete from edge_device where coproperty_id = ${cop}`);
      });
    }
  });

  test("purge clears snapshot and plate past retention, keeps recent and other tenants", async () => {
    const old = await ingestEdgeEvent(ctx(COP_A), body(EVT_OLD, DEV_A, COP_A, 40), { coproperty_id: COP_A, device_id: DEV_A });
    const recent = await ingestEdgeEvent(ctx(COP_A), body(EVT_NEW, DEV_A, COP_A, 1), { coproperty_id: COP_A, device_id: DEV_A });
    const other = await ingestEdgeEvent(ctx(COP_B), body(EVT_B_OLD, DEV_B, COP_B, 40), { coproperty_id: COP_B, device_id: DEV_B });
    expect(old.status).toBe("stored");
    expect(recent.status).toBe("stored");
    expect(other.status).toBe("stored");

    expect(await purgeExpiredEdgeMedia(ctx(COP_A))).toBe(1);
    expect(await purgeExpiredEdgeMedia(ctx(COP_A))).toBe(0);

    expect(await storedMedia(EVT_OLD, COP_A)).toEqual({ snapshot_ref: null, plate_hash: null });
    expect(await storedMedia(EVT_NEW, COP_A)).toMatchObject({ snapshot_ref: "snap/retention.jpg", plate_hash: "hmac-plate-1" });
    expect(await storedMedia(EVT_B_OLD, COP_B)).toMatchObject({ snapshot_ref: "snap/retention.jpg" });
  });

  test("retention bounds are enforced in the database function", async () => {
    const ingested = await ingestEdgeEvent(ctx(COP_A), body(EVT_OLD, DEV_A, COP_A, 40), { coproperty_id: COP_A, device_id: DEV_A });
    expect(ingested.status).toBe("stored");
    expect(await storedMedia(EVT_OLD, COP_A)).toMatchObject({ snapshot_ref: "snap/retention.jpg" });
    await expectError(() => purgeExpiredEdgeMedia(ctx(COP_A), 3), /retention must be between 7 and 365 days/);
    await expectError(() => purgeExpiredEdgeMedia(ctx(COP_A), 400), /retention must be between 7 and 365 days/);
    expect(await purgeExpiredEdgeMedia(ctx(COP_A), 7)).toBe(1);
  });

  test("the guard trigger refuses media rewrites outside the purge", async () => {
    await ingestEdgeEvent(ctx(COP_A), body(EVT_NEW, DEV_A, COP_A, 1), { coproperty_id: COP_A, device_id: DEV_A });
    const attempt = withTenantContext(ctx(COP_A), (tx) =>
      tx.execute(sql`update edge_event set snapshot_ref = 'snap/tampered.jpg' where event_id = ${EVT_NEW}`),
    );
    await expectError(() => attempt, /purge-only/);
    expect(await storedMedia(EVT_NEW, COP_A)).toMatchObject({ snapshot_ref: "snap/retention.jpg" });
  });

  test("the same cert fingerprint registers in two copropiedades but not twice in one", async () => {
    const insertDevice = (id: string, copropertyId: string, name: string) =>
      db.transaction(async (tx) => {
        await enterOwnerTenantScope(tx, copropertyId);
        await tx.execute(
          sql`insert into edge_device (id, coproperty_id, name, status, cert_fingerprint) values (${id}, ${copropertyId}, ${name}, 'pending', ${FP})`,
        );
      });
    const devA2 = "a9a9a9a9-a9a9-49a9-89a9-a9a9a9a9a9a9";
    const devB2 = "b9b9b9b9-b9b9-49b9-89b9-b9b9b9b9b9b9";
    await insertDevice(devA2, COP_A, "fp-a");
    await insertDevice(devB2, COP_B, "fp-b"); // same fingerprint, other tenant: fine now
    await expectError(
      () => insertDevice("a8a8a8a8-a8a8-48a8-88a8-a8a8a8a8a8a8", COP_A, "fp-a-dup"),
      /edge_device_coproperty_cert_fingerprint_uq|duplicate key/,
    );
    await ownerTx(COP_A, (tx) => tx.execute(sql`delete from edge_device where id = ${devA2}`));
    await ownerTx(COP_B, (tx) => tx.execute(sql`delete from edge_device where id = ${devB2}`));
  });
});
