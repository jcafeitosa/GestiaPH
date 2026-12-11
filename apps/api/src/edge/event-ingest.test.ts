// Edge event ingestion (ADR-031, M71 §5.1, P3 slice 1). Pure checks run everywhere; persistence checks need a migrated
// Postgres (TEST_DATABASE_URL) and run as the owner, like the other tenant tests. Each rejection is checked for its
// stable code and for the absence of any row written.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { enterOwnerTenantScope, withTenantContext } from "../tenant/rls.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../tenant/owner-write.ts";
import type { TenantContext } from "../tenant/types.ts";
import { ingestEdgeEvent } from "./event-ingest.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

const MC = "cccccccc-cccc-4ccc-8ccc-cccccccccce1";
const COP_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaac1";
const COP_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbc1";
const DEV_A = "a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1";
const DEV_B = "b1b1b1b1-b1b1-4b1b-8b1b-b1b1b1b1b1b1";
const DEV_PENDING = "a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2";
const DEV_DISABLED = "a3a3a3a3-a3a3-4a3a-8a3a-a3a3a3a3a3a3";
const CAM_A = "c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1";
const EVT = "e1e1e1e1-e1e1-4e1e-8e1e-e1e1e1e1e1e1";
const NOW = new Date().toISOString();

function body(overrides: Record<string, unknown> = {}) {
  return {
    schema: "gp.edge.event.v1",
    event_id: EVT,
    device_id: DEV_A,
    coproperty_id: COP_A,
    camera_key: "porteria-1",
    zone_key: null,
    kind: "person",
    label: "person",
    score: 0.9105,
    plate_hash: null,
    snapshot_ref: "snap/1.jpg",
    clip_ref: null,
    occurred_at: NOW,
    sent_at: NOW,
    ...overrides,
  };
}

function ctx(copropertyId: string): TenantContext {
  return { userId: "u-edge-ingest", managementCompanyId: MC, copropertyId, roles: ["porteria"] } as unknown as TenantContext;
}

function cert(coproperty: string, device: string) {
  return { coproperty_id: coproperty, device_id: device };
}

/** Counts edge_event rows for one event_id, read as the given tenant (RLS applies). */
async function countRows(copropertyId: string, eventId: string): Promise<number> {
  const rows = await withTenantContext(ctx(copropertyId), (tx) =>
    tx.execute(sql`select count(*)::int as n from edge_event where event_id = ${eventId}`),
  );
  return (rows as unknown as { n: number }[])[0]?.n ?? -1;
}

describe("edge event ingestion: pure checks", () => {
  test("a clear-text plate is refused with invalid_payload", async () => {
    const r = await ingestEdgeEvent(ctx(COP_A), body({ kind: "lpr", plate: "ABC123", plate_hash: "h" }), cert(COP_A, DEV_A));
    expect(r).toEqual({ status: "rejected", code: "invalid_payload", error: "clear-text plate not accepted" });
  });

  test("plate_text is refused too", async () => {
    const r = await ingestEdgeEvent(ctx(COP_A), body({ kind: "lpr", plate_text: "ABC123" }), cert(COP_A, DEV_A));
    expect(r).toMatchObject({ status: "rejected", code: "invalid_payload" });
  });

  test("a plate_hash on a non-lpr event is refused", async () => {
    const r = await ingestEdgeEvent(ctx(COP_A), body({ kind: "person", plate_hash: "h1" }), cert(COP_A, DEV_A));
    expect(r).toMatchObject({ status: "rejected", code: "invalid_payload" });
  });

  test("a tenant context that differs from the certificate is refused as tenant_mismatch", async () => {
    const r = await ingestEdgeEvent(ctx(COP_B), body(), cert(COP_A, DEV_A));
    expect(r).toEqual({
      status: "rejected",
      code: "tenant_mismatch",
      error: "tenant context does not match the device certificate",
    });
  });

  test("a body naming another coproperty than the certificate is refused as invalid_payload", async () => {
    const r = await ingestEdgeEvent(ctx(COP_B), body({ coproperty_id: COP_A }), cert(COP_B, DEV_A));
    expect(r).toEqual({
      status: "rejected",
      code: "invalid_payload",
      error: "coproperty_id does not match the device certificate",
    });
  });
});

describe.skipIf(!DB_TESTS)("edge event ingestion (Postgres)", () => {
  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: MC, legalName: "Edge ingest MC" });
    await ownerInsertCoproperties([
      { id: COP_A, managementCompanyId: MC, displayName: "Ingest A", countryCode: "CO" },
      { id: COP_B, managementCompanyId: MC, displayName: "Ingest B", countryCode: "CO" },
    ]);
    await db.transaction(async (tx) => {
      await enterOwnerTenantScope(tx, COP_A);
      await tx.execute(sql`insert into edge_device (id, coproperty_id, name, status) values
        (${DEV_A}, ${COP_A}, 'ingest-a', 'enrolled'),
        (${DEV_PENDING}, ${COP_A}, 'ingest-pending', 'pending'),
        (${DEV_DISABLED}, ${COP_A}, 'ingest-disabled', 'disabled')`);
      await tx.execute(sql`insert into camera (id, coproperty_id, device_id, camera_key, name, purpose)
        values (${CAM_A}, ${COP_A}, ${DEV_A}, 'porteria-1', 'Portería', 'porteria')`);
    });
    await db.transaction(async (tx) => {
      await enterOwnerTenantScope(tx, COP_B);
      await tx.execute(sql`insert into edge_device (id, coproperty_id, name, status)
        values (${DEV_B}, ${COP_B}, 'ingest-b', 'enrolled')`);
    });
  });

  afterAll(async () => {
    await db.transaction(async (tx) => {
      for (const id of [COP_A, COP_B]) {
        await enterOwnerTenantScope(tx, id);
        await tx.execute(sql`delete from edge_event where coproperty_id = ${id}`);
        await tx.execute(sql`delete from camera where coproperty_id = ${id}`);
        await tx.execute(sql`delete from edge_device where coproperty_id = ${id}`);
      }
    });
  });

  test("an enrolled device's event is stored, with the row matching the event", async () => {
    const r = await ingestEdgeEvent(ctx(COP_A), body(), cert(COP_A, DEV_A));
    expect(r).toEqual({ status: "stored", eventId: EVT, cameraLinked: true });
    const row = await withTenantContext(ctx(COP_A), (tx) =>
      tx.execute(sql`select kind, label, score::text as score, snapshot_ref, device_id, camera_id from edge_event where event_id = ${EVT}`),
    );
    const [first] = row as unknown as { kind: string; label: string; score: string; snapshot_ref: string; device_id: string; camera_id: string }[];
    expect(first).toMatchObject({ kind: "person", label: "person", score: "0.910", snapshot_ref: "snap/1.jpg", device_id: DEV_A, camera_id: CAM_A });
  });

  test("a redelivered event is a duplicate and leaves exactly one row", async () => {
    expect(await ingestEdgeEvent(ctx(COP_A), body(), cert(COP_A, DEV_A))).toEqual({
      status: "duplicate",
      eventId: EVT,
    });
    expect(await countRows(COP_A, EVT)).toBe(1);
  });

  test("an unknown camera_key stores the event with camera_id null", async () => {
    const id = "e4e4e4e4-e4e4-4e4e-8e4e-e4e4e4e4e4e4";
    const r = await ingestEdgeEvent(ctx(COP_A), body({ event_id: id, camera_key: "garagem-9" }), cert(COP_A, DEV_A));
    expect(r).toEqual({ status: "stored", eventId: id, cameraLinked: false });
    const rows = await withTenantContext(ctx(COP_A), (tx) =>
      tx.execute(sql`select camera_id from edge_event where event_id = ${id}`),
    );
    expect((rows as unknown as { camera_id: string | null }[])[0]?.camera_id).toBeNull();
  });

  test("a pending device cannot publish; nothing is written", async () => {
    const id = "e2e2e2e2-e2e2-4e2e-8e2e-e2e2e2e2e2e2";
    const r = await ingestEdgeEvent(ctx(COP_A), body({ event_id: id, device_id: DEV_PENDING }), cert(COP_A, DEV_PENDING));
    expect(r).toEqual({ status: "rejected", code: "device_not_enrolled", error: "device is not enrolled" });
    expect(await countRows(COP_A, id)).toBe(0);
  });

  test("a disabled device cannot publish; nothing is written", async () => {
    const id = "e5e5e5e5-e5e5-4e5e-8e5e-e5e5e5e5e5e5";
    const r = await ingestEdgeEvent(ctx(COP_A), body({ event_id: id, device_id: DEV_DISABLED }), cert(COP_A, DEV_DISABLED));
    expect(r).toMatchObject({ status: "rejected", code: "device_not_enrolled" });
    expect(await countRows(COP_A, id)).toBe(0);
  });

  test("a device unknown in the coproperty is device_unknown; nothing is written", async () => {
    const id = "e6e6e6e6-e6e6-4e6e-8e6e-e6e6e6e6e6e6";
    const unknown = "f6f6f6f6-f6f6-4f6f-8f6f-f6f6f6f6f6f6";
    const r = await ingestEdgeEvent(ctx(COP_A), body({ event_id: id, device_id: unknown }), cert(COP_A, unknown));
    expect(r).toEqual({ status: "rejected", code: "device_unknown", error: "device is not registered in this coproperty" });
    expect(await countRows(COP_A, id)).toBe(0);
  });

  test("tenant B cannot store an event through tenant A's device; no row appears in either tenant", async () => {
    const id = "e3e3e3e3-e3e3-4e3e-8e3e-e3e3e3e3e3e3";
    const r = await ingestEdgeEvent(ctx(COP_B), body({ event_id: id, coproperty_id: COP_B }), cert(COP_B, DEV_A));
    expect(r).toEqual({ status: "rejected", code: "device_unknown", error: "device is not registered in this coproperty" });
    expect(await countRows(COP_A, id)).toBe(0);
    expect(await countRows(COP_B, id)).toBe(0);
  });

  test("the same event_id in tenant B is stored, not a duplicate of tenant A", async () => {
    const r = await ingestEdgeEvent(ctx(COP_B), body({ event_id: EVT, coproperty_id: COP_B, device_id: DEV_B }), cert(COP_B, DEV_B));
    expect(r).toEqual({ status: "stored", eventId: EVT, cameraLinked: false });
    expect(await countRows(COP_B, EVT)).toBe(1);
    expect(await countRows(COP_A, EVT)).toBe(1);
  });

  test("an lpr event stores its plate_hash and no clear-text plate", async () => {
    const id = "e7e7e7e7-e7e7-4e7e-8e7e-e7e7e7e7e7e7";
    const r = await ingestEdgeEvent(
      ctx(COP_A),
      body({ event_id: id, kind: "lpr", label: "vehicle", plate_hash: "hmac-abc" }),
      cert(COP_A, DEV_A),
    );
    expect(r).toMatchObject({ status: "stored" });
    const rows = await withTenantContext(ctx(COP_A), (tx) =>
      tx.execute(sql`select plate_hash from edge_event where event_id = ${id}`),
    );
    expect((rows as unknown as { plate_hash: string }[])[0]?.plate_hash).toBe("hmac-abc");
  });
});
