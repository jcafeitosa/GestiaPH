// Edge event ingestion (ADR-031, M71 §5.1, P3 slice 1). Pure checks run everywhere; the persistence checks need a
// migrated Postgres (TEST_DATABASE_URL) and run as the owner, like the other tenant tests.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { enterOwnerTenantScope } from "../tenant/rls.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../tenant/owner-write.ts";
import type { TenantContext } from "../tenant/types.ts";
import { ingestEdgeEvent } from "./event-ingest.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

const MC = "cccccccc-cccc-4ccc-8ccc-cccccccccce1";
const COP_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaac1";
const COP_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbc1";
const DEV_A = "a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1";
const DEV_PENDING = "a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2";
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
    score: 0.91,
    plate_hash: null,
    snapshot_ref: null,
    clip_ref: null,
    occurred_at: NOW,
    sent_at: NOW,
    ...overrides,
  };
}

function ctx(copropertyId: string): TenantContext {
  return { userId: "u-edge-ingest", managementCompanyId: MC, copropertyId, roles: ["porteria"] } as unknown as TenantContext;
}

describe("edge event ingestion: pure checks", () => {
  test("a clear-text plate is refused before any write", async () => {
    const r = await ingestEdgeEvent(ctx(COP_A), body({ kind: "lpr", plate: "ABC123", plate_hash: "h" }), {
      coproperty_id: COP_A,
      device_id: DEV_A,
    });
    expect(r).toEqual({ status: "rejected", error: "clear-text plate not accepted" });
  });

  test("a tenant context that differs from the certificate is refused before any query", async () => {
    const r = await ingestEdgeEvent(ctx(COP_B), body(), { coproperty_id: COP_A, device_id: DEV_A });
    expect(r).toEqual({ status: "rejected", error: "tenant context does not match the device certificate" });
  });

  test("an event naming another coproperty than the certificate is rejected", async () => {
    const r = await ingestEdgeEvent(ctx(COP_B), body(), { coproperty_id: COP_B, device_id: DEV_A });
    expect(r.status).toBe("rejected");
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
      await tx.execute(sql`insert into edge_device (id, coproperty_id, name, status)
        values (${DEV_A}, ${COP_A}, 'ingest-a', 'enrolled'),
               (${DEV_PENDING}, ${COP_A}, 'ingest-pending', 'pending')`);
    });
  });

  afterAll(async () => {
    await db.transaction(async (tx) => {
      for (const id of [COP_A, COP_B]) {
        await enterOwnerTenantScope(tx, id);
        await tx.execute(sql`delete from edge_event where coproperty_id = ${id}`);
        await tx.execute(sql`delete from edge_device where coproperty_id = ${id}`);
      }
    });
  });

  test("an enrolled device's event is stored once", async () => {
    const first = await ingestEdgeEvent(ctx(COP_A), body(), { coproperty_id: COP_A, device_id: DEV_A });
    expect(first).toEqual({ status: "stored", eventId: EVT });
  });

  test("a redelivered event is a duplicate, not a second row", async () => {
    const again = await ingestEdgeEvent(ctx(COP_A), body(), { coproperty_id: COP_A, device_id: DEV_A });
    expect(again).toEqual({ status: "duplicate", eventId: EVT });
    const rows = await db.transaction(async (tx) => {
      await enterOwnerTenantScope(tx, COP_A);
      return tx.execute(sql`select count(*)::int as n from edge_event where event_id = ${EVT}`);
    });
    expect((rows as unknown as { n: number }[])[0]?.n).toBe(1);
  });

  test("a pending device cannot publish events", async () => {
    const r = await ingestEdgeEvent(ctx(COP_A), body({ event_id: "e2e2e2e2-e2e2-4e2e-8e2e-e2e2e2e2e2e2", device_id: DEV_PENDING }), {
      coproperty_id: COP_A,
      device_id: DEV_PENDING,
    });
    expect(r).toEqual({ status: "rejected", error: "device is not enrolled" });
  });

  test("tenant B cannot store an event for tenant A's device", async () => {
    const r = await ingestEdgeEvent(ctx(COP_B), body({ event_id: "e3e3e3e3-e3e3-4e3e-8e3e-e3e3e3e3e3e3", coproperty_id: COP_B }), {
      coproperty_id: COP_B,
      device_id: DEV_A,
    });
    expect(r.status).toBe("rejected");
  });
});
