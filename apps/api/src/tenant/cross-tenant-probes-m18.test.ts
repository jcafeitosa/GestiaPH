// G-TENANT criterion 5, group m18: A→B probes for move_policy and move_request (M18 Mudanzas).
// The harness (cross-tenant-probe.ts) seeds one row per coproperty through the owner, then runs read, INSERT, UPDATE and
// DELETE checks as tenant A against B's row. Needs TEST_DATABASE_URL. Fixture ids carry the prefix `cross-m18-` so cleanup
// removes only this file's rows.
import { describe } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { movePolicy, moveRequest, units } from "../db/schema.ts";
import { DEV_MANAGEMENT_COMPANY_ID } from "./dev-store.ts";
import { DB_TESTS, defineProbeSuite, parentOf, setParent, type Probe } from "./cross-tenant-probe.ts";

const DEV_MC = DEV_MANAGEMENT_COMPANY_ID;

const PROBES: Probe[] = [
  {
    table: "move_policy",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co) => {
      await tx.insert(movePolicy).values({
        copropertyId: co,
        countryCode: "CO",
        maxMovesPerDay: 5,
        updatedBy: "cross-m18",
      })
        // One policy row per coproperty: an earlier seed may already hold it.
        .onConflictDoUpdate({ target: movePolicy.copropertyId, set: { updatedBy: "cross-m18" } });
      return sql`coproperty_id = ${co}::uuid`;
    },
    mutate: sql`max_moves_per_day = 99`,
    cleanup: async (tx) => {
      await tx.execute(sql`delete from move_policy where updated_by = 'cross-m18'`);
    },
  },
  {
    table: "move_request",
    parents: async (tx, co, scope) => {
      // move_request has a composite FK to unit (id, coproperty_id). The unit is seeded for each coproperty, so the
      // attack reuses B's unit and only the policy WITH CHECK refuses the row.
      const [unit] = await tx
        .insert(units)
        .values({
          copropertyId: co,
          countryCode: "CO",
          unitCode: `cross-m18-unit-${randomUUID().slice(0, 8)}`,
          unitType: "apartamento",
          kindCode: "apartamento",
        })
        .returning({ id: units.id });
      if (!unit) throw new Error("unit insert returned no row");
      setParent(scope, "mr-unit", co, unit.id);
    },
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      await tx.insert(moveRequest).values({
        id,
        copropertyId: co,
        countryCode: "CO",
        unitId: parentOf(ctx.scope, "mr-unit", co),
        direction: "in",
        windowStart: new Date("2027-01-12T14:00:00Z"),
        windowEnd: new Date("2027-01-12T18:00:00Z"),
        companyName: "cross-m18",
        requestedBy: "cross-m18",
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`company_name = 'pwned'`,
    cleanup: async (tx) => {
      await tx.execute(sql`delete from move_request where requested_by = 'cross-m18'`);
      await tx.execute(sql`delete from "unit" where unit_code like 'cross-m18-unit-%'`);
    },
  },
];

describe.skipIf(!DB_TESTS)("G-TENANT 5 (m18): tenant A never reads, writes or moves tenant B's move rows", () => {
  defineProbeSuite(PROBES, {
    tables: ["move_policy", "move_request"],
  });
});

