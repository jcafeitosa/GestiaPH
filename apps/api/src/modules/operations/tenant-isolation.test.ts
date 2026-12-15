// Tenant isolation for the operations tables converted to Postgres. A row created under coproperty A must be
// listed for A and must not be listed or readable under coproperty B. The raw read goes through the RLS role
// with B's scope and filters by id only, so only the policy can hide the row. Needs TEST_DATABASE_URL.
import { ownerTx } from "../../tenant/owner-write.ts";
import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { commonArea, obligation, parcel, sacTicket, visitorLog, workTask } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
} from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  createPqrs,
  createReservation,
  createSecurityIncident,
  listCommonAreas,
  listObligations,
  listParcels,
  listPqrs,
  listReservations,
  listSacTickets,
  listSecurityIncidents,
  listVisitors,
  listWorkTasks,
} from "./store.ts";
import { resetOperationsFixtures, SEED_UNITS } from "./fixture-store.ts";

const ctxFor = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.ADMIN_PH],
});
const ctxA = ctxFor(DEV_COPROPERTY_A);
const ctxB = ctxFor(DEV_COPROPERTY_B);

type Probe = {
  table: string;
  /** Creates one row under coproperty A and returns its id. */
  create: () => Promise<string>;
  list: (ctx: TenantContext) => Promise<Array<{ id: string; copropertyId: string }>>;
};

async function createReservationUnderA(): Promise<string> {
  const result = await createReservation(ctxA, {
    area_id: "area-bbq",
    unit_id: SEED_UNITS["1204"],
    // Relative to now so the RN-9 window (24 h to 90 days) never turns this test into a time bomb.
    starts_at: new Date(Date.now() + 10 * 86_400_000).toISOString(),
    ends_at: new Date(Date.now() + 10 * 86_400_000 + 2 * 3_600_000).toISOString(),
    guest_count: 2,
  });
  if (!result.ok) throw new Error(`reservation not created: ${result.code}`);
  return result.reservation.id;
}

// The app role has no INSERT on these tables (migration 0013 grants SELECT only, or SELECT and UPDATE(status)).
// Their rows are seeded by the owner connection, as seedOperationsFixtures does.
const probes: Probe[] = [
  {
    table: "obligation",
    create: async () => {
      const id = "iso-obl";
      await ownerTx(DEV_COPROPERTY_A, (tx) => tx.insert(obligation).values({
        id,
        copropertyId: DEV_COPROPERTY_A,
        title: "Iso obligation",
        dueDate: "2026-06-30",
        area: "LEGAL",
        councilSignatureRequired: false,
      }));
      return id;
    },
    list: listObligations,
  },
  {
    table: "pqrs",
    create: async () => (await createPqrs(ctxA, "Iso pqrs", "PQRS-QUE", "M5")).id,
    list: listPqrs,
  },
  {
    table: "common_area",
    create: async () => {
      const id = "iso-area";
      await ownerTx(DEV_COPROPERTY_A, (tx) => tx.insert(commonArea).values({
        id,
        copropertyId: DEV_COPROPERTY_A,
        name: "Iso area",
        maxOccupancy: 10,
        approvalMode: "auto",
      }));
      return id;
    },
    list: listCommonAreas,
  },
  {
    table: "reservation",
    create: createReservationUnderA,
    list: async (ctx) => (await listReservations(ctx)).items,
  },
  {
    table: "work_task",
    create: async () => {
      const id = "iso-task";
      await ownerTx(DEV_COPROPERTY_A, (tx) => tx.insert(workTask).values({
        id,
        copropertyId: DEV_COPROPERTY_A,
        title: "Iso task",
        status: "todo",
        priority: "routine",
        sourceType: "manual",
        sourceId: null,
        dueAt: null,
      }));
      return id;
    },
    list: listWorkTasks,
  },
  {
    table: "security_incident",
    create: async () =>
      (await createSecurityIncident(ctxA, { kind: "novedad", severity: "low", summary: "Iso incident" })).id,
    list: listSecurityIncidents,
  },
  {
    table: "sac_ticket",
    create: async () => {
      const id = "iso-sac";
      await ownerTx(DEV_COPROPERTY_A, (tx) => tx.insert(sacTicket).values({
        id,
        copropertyId: DEV_COPROPERTY_A,
        tier: "L2",
        subject: "Iso ticket",
        status: "nuevo",
      }));
      return id;
    },
    list: listSacTickets,
  },
  {
    table: "visitor_log",
    create: async () => {
      const id = "iso-visitor";
      await ownerTx(DEV_COPROPERTY_A, (tx) => tx.insert(visitorLog).values({
        id,
        copropertyId: DEV_COPROPERTY_A,
        visitorName: "Iso visitor",
        checkedInAt: new Date("2026-12-09T08:00:00.000Z"),
      }).onConflictDoNothing());
      return id;
    },
    list: listVisitors,
  },
  {
    table: "parcel",
    create: async () => {
      const id = "iso-parcel";
      await ownerTx(DEV_COPROPERTY_A, (tx) => tx.insert(parcel).values({
        id,
        copropertyId: DEV_COPROPERTY_A,
        recipientUnit: "1204",
        receivedAt: new Date("2026-12-09T08:00:00.000Z"),
      }));
      return id;
    },
    list: listParcels,
  },
];

// Queries Postgres: runs only when TEST_DATABASE_URL is set (the tenant-rls CI job sets it).
const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

beforeEach(async () => {
  await resetOperationsFixtures();
});

afterAll(async () => {
  if (DB_TESTS) await resetOperationsFixtures();
});

describe.skipIf(!DB_TESTS)("operations tables: a row created under coproperty A is invisible under coproperty B", () => {
  for (const probe of probes) {
    test(`${probe.table}`, async () => {
      const id = await probe.create();

      const listedForA = await probe.list(ctxA);
      expect(listedForA.map((r) => r.id)).toContain(id);

      const listedForB = await probe.list(ctxB);
      expect(listedForB.map((r) => r.id)).not.toContain(id);
      expect(listedForB.every((r) => r.copropertyId === DEV_COPROPERTY_B)).toBe(true);

      const rawForA = await withTenantContext(ctxA, (tx) =>
        tx.execute(sql`select id from ${sql.identifier(probe.table)} where id = ${id}`),
      );
      expect(rawForA).toHaveLength(1);

      const rawForB = await withTenantContext(ctxB, (tx) =>
        tx.execute(sql`select id from ${sql.identifier(probe.table)} where id = ${id}`),
      );
      expect(rawForB).toHaveLength(0);
    });
  }
});
