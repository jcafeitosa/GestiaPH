// G-TENANT criterion 5, M23: A→B probes for the patrimonio tables (migration 0111).
// The harness (cross-tenant-probe.ts) seeds one row per coproperty through the owner, then runs read, INSERT, UPDATE
// and DELETE checks as tenant A against B's rows. Each link/history probe seeds its own parent asset (and, where the
// composite FK demands it, a work task or a document asset) inside the same coproperty.
// asset_activity is append-only (trigger refuses UPDATE/DELETE for every role), so its cleanup truncates the table,
// the same pattern as work_task_event in cross-tenant-probes-g3.test.ts.
// Needs TEST_DATABASE_URL. Fixture codes carry the prefix `CROSS-M23-` so cleanup removes only this file's rows.
import { describe, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import {
  assetActivity,
  assetDecommissionApprovalUses,
  assetDocumentLinks,
  assets,
  assetWorkLinks,
  documentAssets,
  documentFolders,
  workTask,
} from "../db/schema.ts";
import { DEV_MANAGEMENT_COMPANY_ID } from "./dev-store.ts";
import { DB_TESTS, defineProbeSuite, parentOf, setParent, type Probe } from "./cross-tenant-probe.ts";

const DEV_MC = DEV_MANAGEMENT_COMPANY_ID;

type Tx = Parameters<Probe["parents"]>[0];

async function seedAsset(tx: Tx, co: string, kind: string, scope: Parameters<Probe["parents"]>[2]) {
  const id = randomUUID();
  setParent(scope, kind, co, id);
  await tx.insert(assets).values({
    id,
    copropertyId: co,
    countryCode: "CO",
    assetCode: `CROSS-M23-${randomUUID().slice(0, 8).toUpperCase()}`,
    name: "cross-m23",
    category: "other",
    locationZone: "cross",
    createdBy: "cross-probe",
  });
  return id;
}

async function cleanupAssets(tx: Tx) {
  await tx.execute(sql`delete from asset_decommission_approval_use where approval_id like 'cross-m23-%'`);
  await tx.execute(sql`delete from asset_document_link where linked_by = 'cross-probe'`);
  await tx.execute(sql`delete from asset_work_link where linked_by = 'cross-probe'`);
  await tx.execute(sql`truncate "asset_activity"`);
  await tx.execute(sql`delete from assets where asset_code like 'CROSS-M23-%'`);
}

const PROBES: Probe[] = [
  {
    table: "assets",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co) => {
      const id = randomUUID();
      await tx.insert(assets).values({
        id,
        copropertyId: co,
        countryCode: "CO",
        assetCode: `CROSS-M23-${randomUUID().slice(0, 8).toUpperCase()}`,
        name: "cross-m23",
        category: "other",
        locationZone: "cross",
        createdBy: "cross-probe",
      });
      return sql`id = ${id}::uuid`;
    },
    // name is in the column-level UPDATE grant (migration 0111), so the UPDATE reaches RLS and must change 0 rows.
    mutate: sql`name = 'cross-m23-moved'`,
    cleanup: cleanupAssets,
  },
  {
    table: "asset_activity",
    parents: async (tx, co, scope) => {
      await seedAsset(tx, co, "activityAsset", scope);
    },
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      await tx.insert(assetActivity).values({
        id,
        copropertyId: co,
        countryCode: "CO",
        assetId: parentOf(ctx.scope, "activityAsset", co),
        actorUserId: "cross-probe",
        changeType: "create",
      });
      return sql`id = ${id}::uuid`;
    },
    // gestiaph_app has SELECT/INSERT only on asset_activity: the harness asserts the 42501 grant refusal.
    mutate: sql`change_type = 'status'`,
    cleanup: cleanupAssets,
  },
  {
    table: "asset_work_link",
    parents: async (tx, co, scope) => {
      await seedAsset(tx, co, "workAsset", scope);
      const taskId = `cross-m23-${randomUUID().slice(0, 8)}`;
      setParent(scope, "workTask", co, taskId);
      await tx.insert(workTask).values({
        id: taskId,
        copropertyId: co,
        title: "cross-m23",
        status: "todo",
        priority: "routine",
        sourceType: "manual",
      });
    },
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      await tx.insert(assetWorkLinks).values({
        id,
        copropertyId: co,
        countryCode: "CO",
        assetId: parentOf(ctx.scope, "workAsset", co),
        workTaskId: parentOf(ctx.scope, "workTask", co),
        linkedBy: "cross-probe",
      });
      return sql`id = ${id}::uuid`;
    },
    // unlinked_at is the only UPDATE-granted column (soft unlink), so the UPDATE reaches RLS and must change 0 rows.
    mutate: sql`unlinked_at = now()`,
    cleanup: async (tx) => {
      await cleanupAssets(tx);
      await tx.execute(sql`delete from work_task where id like 'cross-m23-%'`);
    },
  },
  {
    table: "asset_document_link",
    parents: async (tx, co, scope) => {
      await seedAsset(tx, co, "docAsset", scope);
      const folderId = randomUUID();
      await tx.insert(documentFolders).values({
        id: folderId,
        copropertyId: co,
        countryCode: "CO",
        category: "GOV",
        name: `cross-m23-${randomUUID().slice(0, 8)}`,
      });
      const documentId = randomUUID();
      setParent(scope, "document", co, documentId);
      await tx.insert(documentAssets).values({
        id: documentId,
        copropertyId: co,
        countryCode: "CO",
        folderId,
        title: "cross-m23",
        createdBy: "cross-probe",
      });
    },
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      await tx.insert(assetDocumentLinks).values({
        id,
        copropertyId: co,
        countryCode: "CO",
        assetId: parentOf(ctx.scope, "docAsset", co),
        documentAssetId: parentOf(ctx.scope, "document", co),
        linkedBy: "cross-probe",
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`unlinked_at = now()`,
    cleanup: async (tx) => {
      await cleanupAssets(tx);
      await tx.execute(sql`delete from document_asset where title = 'cross-m23'`);
      await tx.execute(sql`delete from document_folder where name like 'cross-m23-%'`);
    },
  },
  {
    table: "asset_decommission_approval_use",
    parents: async (tx, co, scope) => {
      await seedAsset(tx, co, "approvalAsset", scope);
    },
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      await tx.insert(assetDecommissionApprovalUses).values({
        id,
        copropertyId: co,
        approvalId: `cross-m23-${id}`,
        assetId: parentOf(ctx.scope, "approvalAsset", co),
      });
      return sql`id = ${id}::uuid`;
    },
    // gestiaph_app has SELECT/INSERT only here: the harness asserts the 42501 grant refusal.
    mutate: sql`approval_id = 'cross-m23-moved'`,
    cleanup: cleanupAssets,
  },
];

// Under REQUIRE_DB a missing database is a failure, not a silent skip (same pattern as the M24 probes).
test("T-2 guard: TEST_DATABASE_URL is set where REQUIRE_DB is set (the M23 probes below must run)", () => {
  if (process.env.REQUIRE_DB && !DB_TESTS) {
    throw new Error("TEST_DATABASE_URL is required with REQUIRE_DB: the M23 cross-tenant probes must not skip");
  }
});

describe.skipIf(!DB_TESTS)("T-2: G-TENANT 5 (m23): tenant A never reads, writes or moves tenant B's patrimonio rows", () => {
  defineProbeSuite(PROBES, {
    tables: ["assets", "asset_activity", "asset_work_link", "asset_document_link", "asset_decommission_approval_use"],
  });
});
