// Edge pairing (ADR-031, M71 P2 slice 2). The service flow needs a migrated Postgres (TEST_DATABASE_URL); the handler
// input checks run everywhere.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { edgeAnnounces } from "../db/schema.ts";
import { withTenantContext, enterOwnerTenantScope } from "../tenant/rls.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../tenant/owner-write.ts";
import type { TenantContext } from "../tenant/types.ts";
import { hashPairingCode } from "./enrollment.ts";
import { announceLimiter, handleEdgeAnnounce, handleEdgeAnnounceStatus } from "./pairing-handlers.ts";
import {
  EdgeDeviceNameTakenError,
  EdgePairingInvalidError,
  announceDevice,
  announceStatus,
  claimPairing,
} from "./pairing-service.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

describe("edge pairing handlers: input checks", () => {
  test("announce rejects a body without a valid device_key", async () => {
    announceLimiter.reset();
    const res = await handleEdgeAnnounce(
      new Request("http://x/v1/edge/announce", { method: "POST", body: JSON.stringify({ device_key: "nope" }) }),
    );
    expect(res.status).toBe(400);
  });

  test("status without a bearer token is unauthenticated", async () => {
    const res = await handleEdgeAnnounceStatus(new Request("http://x/v1/edge/announce/status"));
    expect(res.status).toBe(401);
  });

  test("announce is rate limited per client address", async () => {
    announceLimiter.reset();
    let last = 0;
    for (let i = 0; i < 12; i++) {
      const res = await handleEdgeAnnounce(
        new Request("http://x/v1/edge/announce", {
          method: "POST",
          headers: { "x-real-ip": "203.0.113.9" },
          body: JSON.stringify({ device_key: "nope" }),
        }),
      );
      last = res.status;
    }
    expect(last).toBe(429);
    announceLimiter.reset();
  });

  test("announce bucket is keyed on X-Real-IP, not on a client-controlled X-Forwarded-For", async () => {
    announceLimiter.reset();
    const announce = (headers: Record<string, string>) =>
      handleEdgeAnnounce(
        new Request("http://x/v1/edge/announce", {
          method: "POST",
          headers,
          body: JSON.stringify({ device_key: "nope" }),
        }),
      );
    // Same X-Real-IP with a rotating X-Forwarded-For: all ten pass the input check, the eleventh is limited.
    for (let i = 0; i < 10; i++) {
      expect((await announce({ "x-real-ip": "203.0.113.20", "x-forwarded-for": `198.51.100.${i}` })).status).toBe(400);
    }
    expect((await announce({ "x-real-ip": "203.0.113.20", "x-forwarded-for": "198.51.100.99" })).status).toBe(429);
    // No X-Real-IP: the request does not get a bucket of its own from X-Forwarded-For. It shares the "unknown" bucket.
    for (let i = 0; i < 10; i++) {
      expect((await announce({ "x-forwarded-for": `192.0.2.${i}` })).status).toBe(400);
    }
    expect((await announce({ "x-forwarded-for": "192.0.2.200" })).status).toBe(429);
    announceLimiter.reset();
  });
});

const MC = "cccccccc-cccc-4ccc-8ccc-cccccccccccd";
const COP_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaab1";
const COP_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";

function ctx(copropertyId: string): TenantContext {
  return { userId: "u-edge-test", managementCompanyId: MC, copropertyId, roles: ["admin_ph"] } as unknown as TenantContext;
}

describe.skipIf(!DB_TESTS)("edge pairing service (Postgres)", () => {
  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: MC, legalName: "Edge pairing MC" });
    await ownerInsertCoproperties([
      { id: COP_A, managementCompanyId: MC, displayName: "Pairing A", countryCode: "CO" },
      { id: COP_B, managementCompanyId: MC, displayName: "Pairing B", countryCode: "CO" },
    ]);
  });

  afterAll(async () => {
    // edge_announce is FORCE RLS (migration 0129): the owner deletes one coproperty at a time under its scope.
    // Unbound rows (never claimed) stay: they hold only hashes and the test database is disposable.
    for (const id of [COP_A, COP_B]) {
      await db.transaction(async (tx) => {
        await enterOwnerTenantScope(tx, id);
        await tx.execute(sql`delete from edge_announce where bound_coproperty_id = ${id}`);
      });
    }
    await db.transaction(async (tx) => {
      for (const id of [COP_A, COP_B]) {
        await enterOwnerTenantScope(tx, id);
        await tx.execute(sql`delete from edge_device where coproperty_id = ${id}`);
      }
    });
  });

  test("announce, claim in tenant A, then the appliance sees its device and coproperty", async () => {
    const a = await announceDevice("11111111-1111-4111-8111-111111111111");
    expect(await announceStatus(a.pollToken)).toMatchObject({ status: "waiting" });

    const device = await claimPairing(ctx(COP_A), { code: a.code, name: "portería-a" });
    expect(device.status).toBe("pending");

    const status = await announceStatus(a.pollToken);
    expect(status).toMatchObject({ status: "claimed", deviceId: device.id, copropertyId: COP_A });
  });

  test("the claimed device is invisible to tenant B (RLS)", async () => {
    const a = await announceDevice("22222222-2222-4222-8222-222222222222");
    const device = await claimPairing(ctx(COP_A), { code: a.code, name: "portería-a2" });
    const seenByB = await withTenantContext(ctx(COP_B), (tx) => tx.execute(sql`select id from edge_device`));
    const ids = (seenByB as unknown as { id: string }[]).map((r) => r.id);
    expect(ids).not.toContain(device.id);
  });

  test("a code is single use", async () => {
    const a = await announceDevice("33333333-3333-4333-8333-333333333333");
    await claimPairing(ctx(COP_A), { code: a.code, name: "portería-a3" });
    await expect(claimPairing(ctx(COP_B), { code: a.code, name: "portería-b" })).rejects.toBeInstanceOf(
      EdgePairingInvalidError,
    );
  });

  test("an expired code is refused and an unknown code looks the same", async () => {
    const a = await announceDevice("44444444-4444-4444-8444-444444444444", new Date(Date.now() - 60 * 60 * 1000));
    await expect(claimPairing(ctx(COP_A), { code: a.code, name: "late" })).rejects.toBeInstanceOf(EdgePairingInvalidError);
    await expect(claimPairing(ctx(COP_A), { code: "ZZZZZZZZ", name: "ghost" })).rejects.toBeInstanceOf(
      EdgePairingInvalidError,
    );
    expect(await announceStatus(a.pollToken)).toEqual({ status: "expired" });
  });

  test("a device name is unique inside a coproperty and a failed claim does not consume the code", async () => {
    const a = await announceDevice("55555555-5555-4555-8555-555555555555");
    await claimPairing(ctx(COP_A), { code: a.code, name: "dup-name" });
    const b = await announceDevice("66666666-6666-4666-8666-666666666666");
    await expect(claimPairing(ctx(COP_A), { code: b.code, name: "dup-name" })).rejects.toBeInstanceOf(
      EdgeDeviceNameTakenError,
    );
    // Same code, another name: the failed attempt rolled back, so the code still works.
    const device = await claimPairing(ctx(COP_A), { code: b.code, name: "dup-name-2" });
    expect(device.name).toBe("dup-name-2");
  });

  test("an unknown poll token is reported as expired, not as an error", async () => {
    expect(await announceStatus("x".repeat(43))).toEqual({ status: "expired" });
  });

  test("a claimed announcement is invisible to another tenant, which cannot move it (RLS)", async () => {
    const announced = await announceDevice("77777777-7777-4777-8777-777777777777");
    await claimPairing(ctx(COP_A), { code: announced.code, name: "portería-a7" });
    const codeHash = hashPairingCode(announced.code);

    const seenByA = await withTenantContext(ctx(COP_A), (tx) =>
      tx.select({ id: edgeAnnounces.id }).from(edgeAnnounces).where(eq(edgeAnnounces.codeHash, codeHash)),
    );
    expect(seenByA).toHaveLength(1);

    const seenByB = await withTenantContext(ctx(COP_B), (tx) =>
      tx.select({ id: edgeAnnounces.id }).from(edgeAnnounces).where(eq(edgeAnnounces.codeHash, codeHash)),
    );
    expect(seenByB).toHaveLength(0);

    const moved = await withTenantContext(ctx(COP_B), (tx) =>
      tx.execute(sql`update edge_announce set claimed_at = now() where code_hash = ${codeHash}`),
    );
    expect((moved as unknown as { count: number }).count).toBe(0);

    // The appliance still reads its own row through the poll token, whatever tenant claimed it.
    expect(await announceStatus(announced.pollToken)).toMatchObject({ status: "claimed", copropertyId: COP_A });
  });
});
