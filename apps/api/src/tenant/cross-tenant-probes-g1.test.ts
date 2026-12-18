// G-TENANT criterion 5, group g1: A→B probes for camera, common_area, memberships, obligation, oncall_contact,
// oncall_contact_audit, parcel, parcel_event and person. defineProbeSuite (cross-tenant-probe.ts) seeds one row per coproperty through
// the owner, then asserts under tenant A: no read of B's row, an INSERT with B's coproperty_id is refused, and UPDATE or
// DELETE of B's row change 0 rows (or hit the 42501 grant error where the app role has no such privilege).
//
// platform_support_session is not probed here. Its only SELECT policy keys on app.user_id, and defineProbeSuite's
// post-check reads B's row through ownerTx, which sets no app.user_id, so the row-intact assertion would count 0 for a
// reason unrelated to isolation. See the report for this group.
//
// Needs TEST_DATABASE_URL. Its tables must be listed in PROBED_TABLES (cross-tenant-probe-tables.ts) before it loads.
import { describe } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import {
  cameras,
  commonArea,
  edgeDevices,
  memberships,
  obligation,
  oncallContact,
  oncallContactAudit,
  parcel,
  parcelEvent,
  persons,
  user,
} from "../db/schema.ts";
import { DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "./dev-store.ts";
import { B, DB_TESTS, MC_OTHER, type Probe, defineProbeSuite, findParent, firstId, parentOf, setParent } from "./cross-tenant-probe.ts";

const DEV_MC = DEV_MANAGEMENT_COMPANY_ID;

export const PROBES: Probe[] = [
  {
    table: "camera",
    parents: async (tx, co, scope) => {
      // camera has a composite FK (device_id, coproperty_id) to edge_device, so the device must belong to the same coproperty.
      const device = await tx
        .insert(edgeDevices)
        .values({ copropertyId: co, name: `g1-dev-${randomUUID()}` })
        .returning({ id: edgeDevices.id });
      setParent(scope, "device", co, firstId(device));
    },
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      // The attack carries B's own device, so only the camera's WITH CHECK can refuse it.
      const id = randomUUID();
      await tx.insert(cameras).values({
        id,
        copropertyId: co,
        deviceId: parentOf(ctx.scope, "device", co),
        cameraKey: `g1-cam-${randomUUID()}`,
        name: "g1 cross",
        purpose: "otro",
      });
      return sql`id = ${id}`;
    },
    mutate: sql`name = 'pwned'`,
    cleanup: async (tx, co, scope) => {
      const device = findParent(scope, "device", co);
      if (!device) return;
      await tx.execute(sql`delete from camera where device_id = ${device}::uuid`);
      await tx.execute(sql`delete from edge_device where id = ${device}::uuid`);
    },
  },
  {
    table: "common_area",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      // common_area keys on (coproperty_id, id) with a text id, so the id carries a run-unique prefix.
      const id = `g1-ca-${randomUUID().slice(0, 8)}`;
      await tx.insert(commonArea).values({
        id,
        copropertyId: co,
        name: "g1 cross",
        maxOccupancy: 10,
        approvalMode: "auto",
      });
      if (!ctx.attack) setParent(ctx.scope, "common-area", co, id);
      return sql`id = ${id}`;
    },
    mutate: sql`name = 'pwned'`,
    cleanup: async (tx, co, scope) => {
      const id = findParent(scope, "common-area", co);
      if (id) await tx.execute(sql`delete from common_area where id = ${id}`);
    },
  },
  {
    table: "memberships",
    parents: async (tx, co, scope) => {
      // memberships has a FK to user, so each coproperty gets its own user with one membership.
      const userId = `g1-mem-${randomUUID()}`;
      setParent(scope, "user", co, userId);
      await tx.insert(user).values({
        id: userId,
        name: "g1",
        email: `${userId}@test.local`,
        emailVerified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      // memberships_active_link_insert (migration 0085) refuses a membership unless an ACTIVE coproperty_management
      // link exists for its exact (coproperty, management company). Seed that link for the coproperty first.
      const linkId = randomUUID();
      // B sits under its own management company. Under a shared one, tenant A's context would see B's link through
      // coproperty_management_tenant_read (the management company clause), which is a separate finding (see #482 review).
      const mc = co === B ? MC_OTHER : DEV_MC;
      // Other suites can leave an open link for the same (management company, coproperty) pair, which the unique index
      // coproperty_management_one_active refuses. Reuse that open link and do not record it as ours, so cleanup never
      // deletes a row this probe did not create.
      const inserted = await tx.execute(sql`
        insert into coproperty_management (id, coproperty_id, management_company_id, status, started_at)
        values (${linkId}::uuid, ${co}::uuid, ${mc}::uuid, 'ACTIVE', now())
        on conflict do nothing
        returning id`);
      if (inserted.length > 0) setParent(scope, "link", co, linkId);
    },
    seedManagementCompany: (co) => (co === B ? MC_OTHER : DEV_MC),
    insert: async (tx, co, ctx) => {
      // The attack adds tenant A's own user to coproperty B. That user has no membership in B, so the only refusal
      // available is the WITH CHECK on coproperty_id.
      const userId = ctx.attack ? DEV_USER_ALPHA : parentOf(ctx.scope, "user", co);
      await tx.insert(memberships).values({
        userId,
        copropertyId: co,
        managementCompanyId: ctx.managementCompanyId,
        roles: ["residente"],
      });
      return sql`user_id = ${userId} and coproperty_id = ${co}::uuid`;
    },
    mutate: sql`roles = array['copropietario']::text[]`,
    cleanup: async (tx, co, scope) => {
      // Membership first, then the user it references, then the link the membership needed. The link is removed even
      // when the user is missing, so a rerun never trips coproperty_management_one_active on a leftover row.
      const userId = findParent(scope, "user", co);
      if (userId) {
        await tx.execute(sql`delete from memberships where user_id = ${userId}`);
        await tx.execute(sql`delete from "user" where id = ${userId}`);
      }
      const linkId = findParent(scope, "link", co);
      if (linkId) {
        // The delete policy keys on the link's own management company, which is MC_OTHER for coproperty B.
        const mc = co === B ? MC_OTHER : DEV_MC;
        await tx.execute(sql`select set_config('app.management_company_id', ${mc}, true)`);
        await tx.execute(sql`delete from coproperty_management where id = ${linkId}::uuid`);
      }
    },
  },
  {
    table: "obligation",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = `g1-obl-${randomUUID().slice(0, 8)}`;
      await tx.insert(obligation).values({
        id,
        copropertyId: co,
        title: "g1 cross",
        dueDate: "2026-12-31",
        area: "LEGAL",
        councilSignatureRequired: false,
      });
      if (!ctx.attack) setParent(ctx.scope, "obligation", co, id);
      return sql`id = ${id}`;
    },
    mutate: sql`title = 'pwned'`,
    cleanup: async (tx, co, scope) => {
      const id = findParent(scope, "obligation", co);
      if (id) await tx.execute(sql`delete from obligation where id = ${id}`);
    },
  },
  {
    table: "oncall_contact",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      // escalation_order is unique per coproperty and must be 1..10. The id is generated here, not read back.
      const id = randomUUID();
      await tx.insert(oncallContact).values({
        id,
        copropertyId: co,
        fullName: "g1 cross",
        phone: "0000000",
        schedule: "24h",
        escalationOrder: 10,
      });
      if (!ctx.attack) setParent(ctx.scope, "contact", co, id);
      return sql`id = ${id}`;
    },
    mutate: sql`phone = '0000001'`,
    cleanup: async (tx, co, scope) => {
      const id = findParent(scope, "contact", co);
      if (id) await tx.execute(sql`delete from oncall_contact where id = ${id}`);
    },
  },
  {
    table: "oncall_contact_audit",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      const actor = `g1-audit-${randomUUID()}`;
      await tx.insert(oncallContactAudit).values({
        id,
        copropertyId: co,
        contactId: randomUUID(),
        action: "create",
        actorUserId: actor,
        after: { probe: true },
      });
      if (!ctx.attack) setParent(ctx.scope, "audit-actor", co, actor);
      return sql`id = ${id}`;
    },
    mutate: sql`actor_user_id = 'pwned'`,
    cleanup: async (tx, co, scope) => {
      // The app role has only SELECT and INSERT here, so the audit rows are removed through the owner.
      const actor = findParent(scope, "audit-actor", co);
      if (actor) await tx.execute(sql`delete from oncall_contact_audit where actor_user_id = ${actor}`);
    },
  },
  {
    table: "parcel",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = `g1-par-${randomUUID().slice(0, 8)}`;
      await tx.insert(parcel).values({
        id,
        copropertyId: co,
        recipientUnit: "g1-cross",
        receivedAt: new Date(),
      });
      if (!ctx.attack) setParent(ctx.scope, "parcel", co, id);
      return sql`id = ${id}`;
    },
    mutate: sql`recipient_unit = 'pwned'`,
    cleanup: async (tx, co, scope) => {
      const id = findParent(scope, "parcel", co);
      if (id) await tx.execute(sql`delete from parcel where id = ${id}`);
    },
  },
  {
    // Append-only custody history (migration 0123): parcel_event has no FK to parcel (schema.ts), so the row needs
    // no parent. gestiaph_app holds SELECT and INSERT only, so the UPDATE/DELETE probes hit the 42501 grant refusal.
    // Cleanup disables the append-only trigger for the scoped delete, like fixture-store resetOperationsFixtures.
    table: "parcel_event",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co) => {
      const parcelId = `g1-pev-${randomUUID().slice(0, 8)}`;
      await tx.insert(parcelEvent).values({
        copropertyId: co,
        parcelId,
        fromStatus: null,
        toStatus: "received",
        actorUserId: "g1-cross",
        clientEventId: randomUUID(),
        reason: null,
      });
      return sql`parcel_id = ${parcelId}`;
    },
    mutate: sql`to_status = 'delivered'`,
    cleanup: async (tx) => {
      await tx.execute(sql`alter table "parcel_event" disable trigger "parcel_event_append_only"`);
      try {
        await tx.execute(sql`delete from parcel_event where parcel_id like 'g1-pev-%'`);
      } finally {
        await tx.execute(sql`alter table "parcel_event" enable trigger "parcel_event_append_only"`);
      }
    },
  },
  {
    table: "person",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      // user_id stays null, so the row needs no auth user. The document number is unique per run.
      const id = randomUUID();
      await tx.insert(persons).values({
        id,
        copropertyId: co,
        countryCode: "CO",
        documentType: "CC",
        documentNumber: `g1-${randomUUID().slice(0, 8)}`,
        fullName: "g1 cross",
      });
      if (!ctx.attack) setParent(ctx.scope, "person", co, id);
      return sql`id = ${id}`;
    },
    mutate: sql`full_name = 'pwned'`,
    cleanup: async (tx, co, scope) => {
      const id = findParent(scope, "person", co);
      if (id) await tx.execute(sql`delete from person where id = ${id}`);
    },
  },
];

describe.skipIf(!DB_TESTS)("G-TENANT 5 (g1): tenant A never reads, writes or moves tenant B", () => {
  defineProbeSuite(PROBES, {
    tables: [
      "camera",
      "common_area",
      "memberships",
      "obligation",
      "oncall_contact",
      "oncall_contact_audit",
      "parcel",
      "parcel_event",
      "person",
    ],
  });
});
