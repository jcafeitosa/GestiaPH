// G-TENANT criterion 5, M3 portería: A→B probes for visits, visit_events and visitor_doc_key (migration 0097).
// The harness seeds one row per coproperty through the owner, then runs read, INSERT, UPDATE and DELETE checks as
// tenant A against B's row. visit_events is immutable (trigger visit_events_immutable) and visits is referenced by it,
// so the rows are never deleted: fixture ids and names carry the prefix `cross-m3-`, and each run gets fresh ids.
// Needs TEST_DATABASE_URL.
import { describe } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { accessCodes, units, visitEvents, visitorDocKey, visits } from "../db/schema.ts";
import { DEV_MANAGEMENT_COMPANY_ID } from "./dev-store.ts";
import { DB_TESTS, defineProbeSuite, parentOf, setParent, type Probe } from "./cross-tenant-probe.ts";

const DEV_MC = DEV_MANAGEMENT_COMPANY_ID;
/** Key versions the probe uses sit above any version the app creates, so the primary key never collides. */
const PROBE_KEY_VERSION = 900_000;

async function seedUnit(tx: Parameters<NonNullable<Probe["cleanup"]>>[0], co: string): Promise<string> {
  const [unit] = await tx
    .insert(units)
    .values({
      copropertyId: co,
      countryCode: "CO",
      unitCode: `cross-m3-unit-${randomUUID().slice(0, 8)}`,
      unitType: "apartamento",
      kindCode: "apartamento",
    })
    .returning({ id: units.id });
  if (!unit) throw new Error("unit insert returned no row");
  return unit.id;
}

const PROBES: Probe[] = [
  {
    table: "visits",
    parents: async (tx, co, scope) => {
      setParent(scope, "m3-unit", co, await seedUnit(tx, co));
    },
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      const now = Date.now();
      await tx.insert(visits).values({
        id,
        copropertyId: co,
        countryCode: "CO",
        unitId: parentOf(ctx.scope, "m3-unit", co),
        visitorName: "cross-m3",
        kind: "pre_registered",
        status: "planned",
        validFrom: new Date(now),
        validTo: new Date(now + 86_400_000),
        clientEventId: randomUUID(),
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`status = 'revoked'`,
  },
  {
    table: "visit_events",
    parents: async (tx, co, scope) => {
      const unitId = await seedUnit(tx, co);
      const visitId = randomUUID();
      await tx.insert(visits).values({
        id: visitId,
        copropertyId: co,
        countryCode: "CO",
        unitId,
        visitorName: "cross-m3",
        kind: "pre_registered",
        status: "planned",
        validFrom: new Date(Date.now()),
        validTo: new Date(Date.now() + 86_400_000),
        clientEventId: randomUUID(),
      });
      setParent(scope, "m3-visit", co, visitId);
    },
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      await tx.insert(visitEvents).values({
        id,
        copropertyId: co,
        countryCode: "CO",
        visitId: parentOf(ctx.scope, "m3-visit", co),
        type: "created",
        occurredAt: new Date(),
        clientEventId: randomUUID(),
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`type = 'escalated', reason = 'security_incident'`,
  },
  {
    table: "visitor_doc_key",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co) => {
      const keyVersion = PROBE_KEY_VERSION + Math.floor(Math.random() * 90_000);
      await tx.insert(visitorDocKey).values({
        copropertyId: co,
        keyVersion,
        keyId: randomUUID().replace(/-/g, "").slice(0, 16),
        wrappedDek: Buffer.from("cross-m3-dek"),
        wrappedBlindKey: Buffer.from("cross-m3-blind"),
      });
      return sql`coproperty_id = ${co}::uuid and key_version = ${keyVersion}`;
    },
    mutate: sql`key_id = '0000000000000000'`,
    cleanup: async (tx, co) => {
      await tx.execute(sql`delete from visitor_doc_key where coproperty_id = ${co}::uuid and key_version >= ${PROBE_KEY_VERSION}`);
    },
  },
  {
    table: "access_codes",
    parents: async (tx, co, scope) => {
      const unitId = await seedUnit(tx, co);
      const visitId = randomUUID();
      await tx.insert(visits).values({
        id: visitId,
        copropertyId: co,
        countryCode: "CO",
        unitId,
        visitorName: "cross-m3",
        kind: "pre_registered",
        status: "planned",
        validFrom: new Date(Date.now()),
        validTo: new Date(Date.now() + 86_400_000),
        clientEventId: randomUUID(),
      });
      setParent(scope, "m3-visit-code", co, visitId);
    },
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      await tx.insert(accessCodes).values({
        id,
        copropertyId: co,
        countryCode: "CO",
        visitId: parentOf(ctx.scope, "m3-visit-code", co),
        codeHash: Buffer.from(randomUUID().replace(/-/g, "") + randomUUID().replace(/-/g, ""), "hex"),
        expiresAt: new Date(Date.now() + 86_400_000),
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`revoked_at = now()`,
  },
];

describe.skipIf(!DB_TESTS)("G-TENANT 5 (m3): tenant A never reads, writes or moves tenant B's portería rows", () => {
  defineProbeSuite(PROBES, { tables: ["visits", "visit_events", "visitor_doc_key", "access_codes"] });
});

export { PROBES };
