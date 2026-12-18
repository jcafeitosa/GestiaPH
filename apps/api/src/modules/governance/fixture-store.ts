// Dev seed and test fixtures for governance approvals (RF-169, #441). Kept out of store.ts, which request
// handlers import: the reset runs on the owner connection and must never ship in the production graph.
// Imported only by the seed registry (db/seed) and test suites; the reset also refuses outside dev/test.
import { eq, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { approval, approvalRecord, approvalRequest, approvalVote } from "../../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID } from "../../tenant/dev-store.ts";
import { assertOwnerHelperAllowed } from "../../tenant/owner-write.ts";
import { enterOwnerTenantScope, type DbTx } from "../../tenant/rls.ts";

/** Dev seed: the two fixture approvals with their prior votes cast by synthetic voters. Idempotent. */
export async function seedApprovalFixtures(tx: DbTx, copropertyId: string): Promise<void> {
  await enterOwnerTenantScope(tx, copropertyId);
  await tx
    .insert(approval)
    .values([
      // COP 18,500,000 in minor units (x100): amount_minor stores centavos since #294 (#297).
      // RF-174 (#446): the seeded payment approval is anchored to its payment object, like the seed approval_request below.
      { id: "appr-001", copropertyId, title: "Pago vigilancia Noviembre 2025", amountMinor: 1_850_000_000, quorum: "double", votesRequired: 2, moduleRef: "M36", mode: "DUAL", signatureOrder: "sequential", subjectType: "payment_intent", subjectId: "pay-seed-1" },
      { id: "appr-002", copropertyId, title: "Aprobación rendición Q3 2025", amountMinor: null, quorum: "plenary", votesRequired: 5, moduleRef: "M32", mode: "BOARD_ALL", signatureOrder: "parallel" },
    ])
    .onConflictDoNothing();
  await tx
    .insert(approvalVote)
    .values([
      { copropertyId, approvalId: "appr-001", voterUserId: "seed-voter-1", vote: "approve" },
      { copropertyId, approvalId: "appr-002", voterUserId: "seed-voter-1", vote: "approve" },
      { copropertyId, approvalId: "appr-002", voterUserId: "seed-voter-2", vote: "approve" },
      { copropertyId, approvalId: "appr-002", voterUserId: "seed-voter-3", vote: "approve" },
    ])
    .onConflictDoNothing();
  await tx
    .insert(approvalRequest)
    .values({
      id: "ar-seed-001",
      copropertyId,
      ownerPersonId: "seed-owner-1",
      subjectType: "payment_intent",
      subjectId: "pay-seed-1",
      mode: "DUAL",
      signatureOrder: "sequential",
      reason: "Excepción de agente para pago recurrente",
      status: "pending",
    })
    .onConflictDoNothing();
}

/** Dev and test only: runs on the owner connection (approval_vote has no DELETE grant for the app role). */
export async function resetApprovalFixtures(): Promise<void> {
  assertOwnerHelperAllowed();
  // The dev tenant store is in memory, but the governance events read the coproperty country from Postgres, so the
  // DB suites need the two dev coproperties as real rows. Idempotent, owner connection, tests/dev only.
  await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.management_company_id', ${DEV_MANAGEMENT_COMPANY_ID}, true)`);
    await tx.execute(
      sql`insert into management_companies (id, legal_name) values (${DEV_MANAGEMENT_COMPANY_ID}::uuid, 'GestiaPH dev') on conflict (id) do nothing`,
    );
    for (const co of [DEV_COPROPERTY_A, DEV_COPROPERTY_B]) {
      await tx.execute(sql`select set_config('app.coproperty_id', ${co}, true)`);
      await tx.execute(
        sql`insert into coproperties (id, management_company_id, display_name, country_code)
            values (${co}::uuid, ${DEV_MANAGEMENT_COMPANY_ID}::uuid, ${`Dev ${co.slice(0, 1).toUpperCase()}`}, 'CO')
            on conflict (id) do nothing`,
      );
    }
    await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
    await tx.delete(approvalRecord).where(eq(approvalRecord.copropertyId, DEV_COPROPERTY_A));
    await tx.execute(sql`delete from approval_consumption where coproperty_id = ${DEV_COPROPERTY_A}::uuid`);
    await tx.delete(approvalVote).where(eq(approvalVote.copropertyId, DEV_COPROPERTY_A));
    await tx.delete(approval).where(eq(approval.copropertyId, DEV_COPROPERTY_A));
    await tx.delete(approvalRequest).where(eq(approvalRequest.copropertyId, DEV_COPROPERTY_A));
    await seedApprovalFixtures(tx, DEV_COPROPERTY_A);
  });
}
