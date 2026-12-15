// G-TENANT criterion 5, group g2: A→B probes for pqrs, recording_consent, reservation, sac_ticket, security_alert,
// security_incident, space_node and unit_membership. The harness (cross-tenant-probe.ts) seeds one row per coproperty
// through the owner, then runs read, INSERT, UPDATE and DELETE checks as tenant A against B's row.
// Needs TEST_DATABASE_URL. Fixture ids carry the prefix `cross-g2-` so cleanup removes only this file's rows.
import { describe } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import {
  commonArea,
  copropertyManagements,
  memberships,
  pqrs,
  persons,
  recordingConsents,
  reservation,
  sacTicket,
  securityAlerts,
  securityIncident,
  spaceNodes,
  unitMemberships,
  units,
  user,
} from "../db/schema.ts";
import { DEV_MANAGEMENT_COMPANY_ID } from "./dev-store.ts";
import { DB_TESTS, defineProbeSuite, findParent, parentOf, setParent, type Probe } from "./cross-tenant-probe.ts";

const DEV_MC = DEV_MANAGEMENT_COMPANY_ID;

/**
 * A user row for one coproperty, for the tables whose rows reference a user. RF-166: recording_consent and
 * security_alert now FK to memberships, so the probe user also gets an ACTIVE link and a membership row
 * (removed again by removeUser below, so no probe-owned link outlives the suite).
 */
async function seedUser(tx: Parameters<Probe["parents"]>[0], userId: string, copropertyId: string): Promise<void> {
  await tx.insert(user).values({
    id: userId,
    name: "cross-g2",
    email: `${userId}@test.local`,
    emailVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  await tx
    .insert(copropertyManagements)
    .values({ managementCompanyId: DEV_MC, copropertyId, status: "ACTIVE" })
    .onConflictDoNothing();
  await tx.insert(memberships).values({
    userId,
    copropertyId,
    managementCompanyId: DEV_MC,
    roles: ["residente"],
  });
}

/** Removes a seedUser probe user: membership first, then the link the probe created, then the user row. */
async function removeUser(tx: Parameters<NonNullable<Probe["cleanup"]>>[0], userId: string, copropertyId: string): Promise<void> {
  await tx.execute(sql`delete from memberships where user_id = ${userId}`);
  // No DELETE policy exists on coproperty_management; delete the probe link with RLS disabled (owner only).
  await tx.execute(sql`ALTER TABLE "coproperty_management" DISABLE ROW LEVEL SECURITY`);
  try {
    await tx.execute(
      sql`delete from coproperty_management where management_company_id = ${DEV_MC}::uuid and coproperty_id = ${copropertyId}::uuid`,
    );
  } finally {
    await tx.execute(sql`ALTER TABLE "coproperty_management" ENABLE ROW LEVEL SECURITY`);
  }
  await tx.execute(sql`delete from "user" where id = ${userId}`);
}

const PROBES: Probe[] = [
  {
    table: "pqrs",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co) => {
      // Explicit id, so the table's sequence is not used. Radicado stays inside the integer range.
      const id = `cross-g2-pqrs-${randomUUID()}`;
      await tx.insert(pqrs).values({
        id,
        copropertyId: co,
        radicadoNumber: 1_000_000_000 + Math.floor(Math.random() * 1_000_000_000),
        subject: "cross-g2",
        typeCode: "PQRS-QUE",
        routedTo: "M5",
        status: "open",
        receivedAt: new Date(),
        responseDaysBusiness: 15,
      });
      return sql`id = ${id}`;
    },
    mutate: sql`status = 'closed'`,
    cleanup: async (tx) => {
      await tx.execute(sql`delete from pqrs where id like 'cross-g2-pqrs-%'`);
    },
  },
  {
    table: "recording_consent",
    parents: async (tx, co, scope) => {
      const userId = `cross-g2-rec-${randomUUID()}`;
      setParent(scope, "rec-user", co, userId);
      await seedUser(tx, userId, co);
    },
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      await tx.insert(recordingConsents).values({
        id,
        copropertyId: co,
        room: `cross-g2-room-${randomUUID()}`,
        userId: parentOf(ctx.scope, "rec-user", co),
        noticeVersion: "v1",
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`notice_version = 'pwned'`,
    cleanup: async (tx, co, scope) => {
      await tx.execute(sql`delete from recording_consent where room like 'cross-g2-room-%'`);
      const userId = findParent(scope, "rec-user", co);
      if (userId) await removeUser(tx, userId, co);
    },
  },
  {
    table: "reservation",
    parents: async (tx, co, scope) => {
      // reservation has a composite FK to common_area (coproperty_id, id), so the area is seeded per coproperty.
      const areaId = `cross-g2-area-${randomUUID().slice(0, 8)}`;
      await tx.insert(commonArea).values({
        id: areaId,
        copropertyId: co,
        name: "cross-g2",
        maxOccupancy: 10,
        approvalMode: "auto",
      });
      setParent(scope, "area", co, areaId);
      // unit_id is a uuid FK to unit since migration 0065, so the unit is seeded as a real row of this coproperty.
      const [unit] = await tx
        .insert(units)
        .values({
          copropertyId: co,
          countryCode: "CO",
          unitCode: `cross-g2-unit-${randomUUID().slice(0, 8)}`,
          unitType: "apartamento",
          kindCode: "apartamento",
        })
        .returning({ id: units.id });
      if (!unit) throw new Error("unit insert returned no row");
      setParent(scope, "res-unit", co, unit.id);
    },
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      // The attack carries B's coproperty_id, B's area and B's unit, so the composite FKs pass and only WITH CHECK refuses.
      const id = `cross-g2-res-${randomUUID()}`;
      const startsAt = new Date(Date.now() + 86_400_000);
      await tx.insert(reservation).values({
        id,
        copropertyId: co,
        areaId: parentOf(ctx.scope, "area", co),
        unitId: parentOf(ctx.scope, "res-unit", co),
        startsAt,
        endsAt: new Date(startsAt.getTime() + 3_600_000),
        guestCount: 2,
        status: "pending",
      });
      return sql`id = ${id}`;
    },
    mutate: sql`status = 'cancelled'`,
    cleanup: async (tx) => {
      await tx.execute(sql`delete from reservation where id like 'cross-g2-res-%'`);
      await tx.execute(sql`delete from common_area where id like 'cross-g2-area-%'`);
    },
  },
  {
    table: "sac_ticket",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co) => {
      const id = `cross-g2-sac-${randomUUID()}`;
      await tx.insert(sacTicket).values({ id, copropertyId: co, tier: "L2", subject: "cross-g2", status: "nuevo" });
      return sql`id = ${id}`;
    },
    mutate: sql`subject = 'pwned'`,
    cleanup: async (tx) => {
      await tx.execute(sql`delete from sac_ticket where id like 'cross-g2-sac-%'`);
    },
  },
  {
    table: "security_alert",
    parents: async (tx, co, scope) => {
      const userId = `cross-g2-alert-${randomUUID()}`;
      setParent(scope, "alert-user", co, userId);
      await seedUser(tx, userId, co);
    },
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      await tx.insert(securityAlerts).values({
        id,
        copropertyId: co,
        kind: "panic",
        raisedByUserId: parentOf(ctx.scope, "alert-user", co),
        message: "cross-g2",
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`message = 'pwned'`,
    cleanup: async (tx, co, scope) => {
      await tx.execute(sql`delete from security_alert where message = 'cross-g2'`);
      const userId = findParent(scope, "alert-user", co);
      if (userId) await removeUser(tx, userId, co);
    },
  },
  {
    table: "security_incident",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co) => {
      const id = `cross-g2-inc-${randomUUID()}`;
      await tx.insert(securityIncident).values({
        id,
        copropertyId: co,
        kind: "novedad",
        severity: "low",
        summary: "cross-g2",
        status: "radicado",
      });
      return sql`id = ${id}`;
    },
    mutate: sql`summary = 'pwned'`,
    cleanup: async (tx) => {
      await tx.execute(sql`delete from security_incident where id like 'cross-g2-inc-%'`);
    },
  },
  {
    table: "space_node",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co) => {
      // A root node (parent_id null), so the composite parent FK is not exercised. The attack fails on WITH CHECK.
      const id = randomUUID();
      await tx.insert(spaceNodes).values({
        id,
        copropertyId: co,
        kind: "torre",
        code: `cross-g2-${id.slice(0, 8)}`,
        name: "cross-g2",
        depth: 1,
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`name = 'pwned'`,
    cleanup: async (tx) => {
      await tx.execute(sql`delete from space_node where code like 'cross-g2-%'`);
    },
  },
  {
    table: "unit_membership",
    parents: async (tx, co, scope) => {
      // unit_membership has composite FKs to unit (id, coproperty_id) and person (id, coproperty_id), so both are seeded
      // for each coproperty. The attack reuses B's unit and person, so the FKs pass and only WITH CHECK refuses.
      const [unit] = await tx
        .insert(units)
        .values({
          copropertyId: co,
          countryCode: "CO",
          unitCode: `cross-g2-unit-${randomUUID().slice(0, 8)}`,
          unitType: "apartamento",
          kindCode: "apartamento",
        })
        .returning({ id: units.id });
      if (!unit) throw new Error("unit insert returned no row");
      setParent(scope, "um-unit", co, unit.id);
      const [person] = await tx
        .insert(persons)
        .values({
          copropertyId: co,
          countryCode: "CO",
          documentType: "CC",
          documentNumber: `cross-g2-${randomUUID()}`,
          fullName: "cross-g2",
        })
        .returning({ id: persons.id });
      if (!person) throw new Error("person insert returned no row");
      setParent(scope, "um-person", co, person.id);
    },
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      await tx.insert(unitMemberships).values({
        id,
        unitId: parentOf(ctx.scope, "um-unit", co),
        personId: parentOf(ctx.scope, "um-person", co),
        copropertyId: co,
        role: "residente",
        validFrom: "2026-01-01",
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`valid_to = '2099-01-01'`,
    cleanup: async (tx) => {
      await tx.execute(sql`
        delete from unit_membership
         where unit_id in (select id from "unit" where unit_code like 'cross-g2-unit-%')`);
      await tx.execute(sql`delete from person where document_number like 'cross-g2-%'`);
      await tx.execute(sql`delete from "unit" where unit_code like 'cross-g2-unit-%'`);
    },
  },
];

describe.skipIf(!DB_TESTS)("G-TENANT 5 (g2): tenant A never reads, writes or moves tenant B's rows", () => {
  defineProbeSuite(PROBES, {
    tables: [
      "pqrs",
      "recording_consent",
      "reservation",
      "sac_ticket",
      "security_alert",
      "security_incident",
      "space_node",
      "unit_membership",
    ],
  });
});

export { PROBES };
