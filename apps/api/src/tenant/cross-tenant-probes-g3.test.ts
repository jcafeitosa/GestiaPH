// G-TENANT criterion 5, group g3: A→B probes for visitor_log, walkie_channel, walkie_channel_member, wifi_credential, work_task,
// wifi_nas_device and parcel. The harness (defineProbeSuite) seeds one row per coproperty through the owner, then runs
// the four A→B tests per table. Register these tables in PROBED_TABLES (cross-tenant-probe-tables.ts) and remove them
// from GENERIC_COVERAGE_ALLOW (cross-tenant-rls.test.ts) before this file counts as coverage.
//
// Grants that shape the probes (from the migrations, not from the schema):
//   - visitor_log, parcel: SELECT only for gestiaph_app. INSERT/UPDATE/DELETE are expected to fail with 42501.
//   - work_task: SELECT, plus UPDATE on status (0013) and assignee_user_id (0030) only. has_table_privilege reports no
//     table-level UPDATE, so the probe mutates "title", which the app role cannot update: that is a 42501 refusal.
//   - walkie_channel, wifi_credential, wifi_nas_device: full DML for gestiaph_app, so the RLS policy is what refuses.
// Needs TEST_DATABASE_URL.
import { describe } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import {
  copropertyManagements,
  memberships,
  user,
  visitorLog,
  walkieChannelMembers,
  walkieChannels,
  wifiCredential,
  wifiNasDevice,
  workTask,
  workTaskEvent,
} from "../db/schema.ts";
import { DEV_MANAGEMENT_COMPANY_ID } from "./dev-store.ts";
import { DB_TESTS, defineProbeSuite, findParent, parentOf, setParent, type Probe } from "./cross-tenant-probe.ts";

const DEV_MC = DEV_MANAGEMENT_COMPANY_ID;

export const PROBES: Probe[] = [
  {
    table: "visitor_log",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co) => {
      const id = `cross-v-${randomUUID()}`;
      await tx.insert(visitorLog).values({ id, copropertyId: co, visitorName: "cross", checkedInAt: new Date() });
      return sql`id = ${id}`;
    },
    mutate: sql`visitor_name = 'pwned'`,
    cleanup: async (tx) => {
      // visitor_log_guard refuses every DELETE (0124); disable it around the probe cleanup, the same
      // pattern resetOperationsFixtures uses for its scoped deletes.
      await tx.execute(sql`ALTER TABLE "visitor_log" DISABLE TRIGGER "visitor_log_guard"`);
      try {
        await tx.execute(sql`delete from visitor_log where id like 'cross-v-%'`);
      } finally {
        await tx.execute(sql`ALTER TABLE "visitor_log" ENABLE TRIGGER "visitor_log_guard"`);
      }
    },
  },
  {
    table: "work_task",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co) => {
      const id = `cross-task-${randomUUID().slice(0, 8)}`;
      await tx.insert(workTask).values({
        id,
        copropertyId: co,
        title: "cross",
        status: "todo",
        priority: "routine",
        sourceType: "manual",
      });
      return sql`id = ${id}`;
    },
    // status is granted to gestiaph_app (title is not), so the UPDATE reaches RLS and must change 0 rows for B's row.
    mutate: sql`status = 'done'`,
    cleanup: async (tx) => {
      await tx.execute(sql`delete from work_task where id like 'cross-task-%'`);
    },
  },
  {
    // Append-only history (migration 0105, provisional). The row needs a task of the same coproperty (composite FK).
    // gestiaph_app holds SELECT and INSERT on this table and no UPDATE or DELETE, so the A->B UPDATE is refused with 42501
    // and nothing is changed. The cleanup truncates the table: the append-only trigger refuses row DELETE for every role.
    table: "work_task_event",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co) => {
      const taskId = `cross-evt-${randomUUID().slice(0, 8)}`;
      await tx.insert(workTask).values({
        id: taskId,
        copropertyId: co,
        title: "cross-evt",
        status: "todo",
        priority: "routine",
        sourceType: "manual",
      });
      await tx.insert(workTaskEvent).values({
        copropertyId: co,
        workTaskId: taskId,
        eventType: "created",
        toStatus: "todo",
        actorUserId: "cross-probe",
      });
      return sql`work_task_id = ${taskId}`;
    },
    mutate: sql`to_status = 'done'`,
    cleanup: async (tx) => {
      await tx.execute(sql`truncate "work_task_event"`);
      await tx.execute(sql`delete from work_task where id like 'cross-evt-%'`);
    },
  },
  {
    table: "walkie_channel",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co) => {
      const id = randomUUID();
      await tx.insert(walkieChannels).values({
        id,
        copropertyId: co,
        slug: `cross-${randomUUID().slice(0, 8)}`,
        displayName: "cross",
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`display_name = 'pwned'`,
    cleanup: async (tx) => {
      await tx.execute(sql`delete from walkie_channel where slug like 'cross-%'`);
    },
  },
  {
    table: "walkie_channel_member",
    // The member row references a channel of the same coproperty, so each coproperty gets its own channel first.
    parents: async (tx, co, scope) => {
      const [channel] = await tx
        .insert(walkieChannels)
        .values({ copropertyId: co, slug: `cross-parent-${randomUUID().slice(0, 8)}`, displayName: "cross" })
        .returning({ id: walkieChannels.id });
      setParent(scope, "walkie_channel", co, channel!.id);
    },
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      await tx.insert(walkieChannelMembers).values({
        id,
        copropertyId: co,
        channelId: parentOf(ctx.scope, "walkie_channel", co),
        userId: `cross-member-${randomUUID()}`,
        addedBy: "cross-admin",
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`added_by = 'pwned'`,
    cleanup: async (tx) => {
      await tx.execute(sql`delete from walkie_channel_member where user_id like 'cross-member-%'`);
      await tx.execute(sql`delete from walkie_channel where slug like 'cross-parent-%'`);
    },
  },
  {
    table: "wifi_credential",
    // wifi_credential.user_id references "user" (ON DELETE RESTRICT), so each coproperty gets its own user row first.
    // RF-166: it also FKs to memberships, so the probe user gets an ACTIVE link and a membership row,
    // removed again by the cleanup below.
    parents: async (tx, co, scope) => {
      const userId = `cross-wifi-${randomUUID()}`;
      setParent(scope, "user", co, userId);
      await tx.insert(user).values({
        id: userId,
        name: "cross",
        email: `${userId}@test.local`,
        emailVerified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await tx
        .insert(copropertyManagements)
        .values({ managementCompanyId: DEV_MC, copropertyId: co, status: "ACTIVE" })
        .onConflictDoNothing();
      await tx.insert(memberships).values({
        userId,
        copropertyId: co,
        managementCompanyId: DEV_MC,
        roles: ["residente"],
      });
    },
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      await tx.insert(wifiCredential).values({
        id,
        copropertyId: co,
        userId: parentOf(ctx.scope, "user", co),
        username: `cross-${randomUUID().slice(0, 8)}`,
        passwordHash: `cross-hash-${randomUUID()}`,
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`status = 'revoked'`,
    cleanup: async (tx, co, scope) => {
      await tx.execute(sql`delete from wifi_credential where username like 'cross-%'`);
      const userId = findParent(scope, "user", co);
      if (userId) {
        await tx.execute(sql`delete from memberships where user_id = ${userId}`);
        // No DELETE policy exists on coproperty_management; delete the probe link with RLS disabled (owner only).
        await tx.execute(sql`ALTER TABLE "coproperty_management" DISABLE ROW LEVEL SECURITY`);
        try {
          await tx.execute(
            sql`delete from coproperty_management where management_company_id = ${DEV_MC}::uuid and coproperty_id = ${co}::uuid`,
          );
        } finally {
          await tx.execute(sql`ALTER TABLE "coproperty_management" ENABLE ROW LEVEL SECURITY`);
        }
        await tx.execute(sql`delete from "user" where id = ${userId}`);
      }
    },
  },
  {
    table: "wifi_nas_device",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co) => {
      const id = randomUUID();
      await tx.insert(wifiNasDevice).values({
        id,
        copropertyId: co,
        nasIdentifier: `cross-${randomUUID().slice(0, 8)}`,
        model: "mikrotik",
        apiKeyHash: `cross-key-${randomUUID()}`,
        radiusSecretEnc: `cross-enc-${randomUUID()}`,
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`status = 'disabled'`,
    cleanup: async (tx) => {
      await tx.execute(sql`delete from wifi_nas_device where nas_identifier like 'cross-%'`);
    },
  },
];

describe.skipIf(!DB_TESTS)("G-TENANT 5 (g3): tenant A never reads, writes or moves tenant B", () => {
  defineProbeSuite(PROBES, {
    tables: ["visitor_log", "work_task", "work_task_event", "walkie_channel", "walkie_channel_member", "wifi_credential", "wifi_nas_device"],
  });
});
