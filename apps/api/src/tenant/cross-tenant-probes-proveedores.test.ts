// G-TENANT criterion 5, M24 slice 1: A→B probes for the vendors and contracts tables (migration 0100).
// The harness (cross-tenant-probe.ts) seeds one row per coproperty through the owner, then runs read, INSERT, UPDATE
// and DELETE checks as tenant A against B's rows. For contracts, the vendor of B must not be reachable from A either.
// created_by references "user", so each coproperty gets its own user row first (as in cross-tenant-probes-g6.test.ts).
// Needs TEST_DATABASE_URL. Fixture ids carry the prefix `cross-m24-` so cleanup removes only this file's rows.
import { describe, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { contracts, user, vendors } from "../db/schema.ts";
import { DEV_MANAGEMENT_COMPANY_ID } from "./dev-store.ts";
import { DB_TESTS, defineProbeSuite, findParent, parentOf, setParent, type Probe } from "./cross-tenant-probe.ts";

const DEV_MC = DEV_MANAGEMENT_COMPANY_ID;

async function insertUserRow(tx: Parameters<NonNullable<Probe["cleanup"]>>[0], userId: string) {
  await tx.insert(user).values({
    id: userId,
    name: "cross",
    email: `${userId}@test.local`,
    emailVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

const PROBES: Probe[] = [
  {
    table: "vendors",
    parents: async (tx, co, scope) => {
      const userId = `cross-m24-${randomUUID()}`;
      setParent(scope, "vendorUser", co, userId);
      await insertUserRow(tx, userId);
    },
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      const tag = randomUUID().slice(0, 8);
      await tx.insert(vendors).values({
        id,
        copropertyId: co,
        countryCode: "CO",
        taxIdType: "NIT",
        taxId: `cross-m24-${tag}`,
        name: `cross-m24-${tag}`,
        category: "cross",
        status: "active",
        idempotencyKey: `cross-m24-${tag}`,
        idempotencyFingerprint: "cross-m24",
        createdBy: parentOf(ctx.scope, "vendorUser", co),
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`name = 'cross-m24-moved'`,
    cleanup: async (tx, co, scope) => {
      await tx.execute(sql`delete from contracts where vendor_id in (select id from vendors where tax_id like 'cross-m24-%')`);
      await tx.execute(sql`delete from vendors where tax_id like 'cross-m24-%'`);
      const userId = findParent(scope, "vendorUser", co);
      if (userId) await tx.execute(sql`delete from "user" where id = ${userId}`);
    },
  },
  {
    table: "contracts",
    parents: async (tx, co, scope) => {
      const userId = `cross-m24-${randomUUID()}`;
      setParent(scope, "contractUser", co, userId);
      await insertUserRow(tx, userId);
      const vendorId = randomUUID();
      setParent(scope, "vendor", co, vendorId);
      const tag = randomUUID().slice(0, 8);
      await tx.insert(vendors).values({
        id: vendorId,
        copropertyId: co,
        countryCode: "CO",
        taxIdType: "NIT",
        taxId: `cross-m24-${tag}`,
        name: `cross-m24-${tag}`,
        category: "cross",
        status: "active",
        idempotencyKey: `cross-m24-${tag}`,
        idempotencyFingerprint: "cross-m24",
        createdBy: userId,
      });
    },
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      await tx.insert(contracts).values({
        id,
        copropertyId: co,
        countryCode: "CO",
        vendorId: parentOf(ctx.scope, "vendor", co),
        startsOn: "2026-01-01",
        endsOn: "2026-12-31",
        amountMinor: 1,
        currency: "COP",
        status: "vigente",
        idempotencyKey: `cross-m24-${id}`,
        idempotencyFingerprint: "cross-m24",
        createdBy: parentOf(ctx.scope, "contractUser", co),
      });
      return sql`id = ${id}::uuid`;
    },
    // gestiaph_app has no UPDATE on contracts (migration 0100): the harness then asserts the 42501 grant refusal.
    mutate: sql`sla_text = 'cross-m24-moved'`,
    cleanup: async (tx, co, scope) => {
      await tx.execute(sql`delete from contracts where idempotency_key like 'cross-m24-%'`);
      await tx.execute(sql`delete from vendors where tax_id like 'cross-m24-%'`);
      const userId = findParent(scope, "contractUser", co);
      if (userId) await tx.execute(sql`delete from "user" where id = ${userId}`);
    },
  },
];

// Under REQUIRE_DB a missing database is a failure, not a silent skip (same pattern as vendor-bid-integrity-catalog).
test("T-2 guard: TEST_DATABASE_URL is set where REQUIRE_DB is set (the M24 probes below must run)", () => {
  if (process.env.REQUIRE_DB && !DB_TESTS) {
    throw new Error("TEST_DATABASE_URL is required with REQUIRE_DB: refusing to skip the M24 cross-tenant probes");
  }
});

describe.skipIf(!DB_TESTS)("T-2: G-TENANT 5 (m24): tenant A never reads, writes or moves tenant B's vendors and contracts", () => {
  defineProbeSuite(PROBES, { tables: ["vendors", "contracts"] });
});
