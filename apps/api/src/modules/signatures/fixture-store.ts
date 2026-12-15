// Dev seed and test fixtures for signatures (RF-169, #441). Kept out of store.ts, which request handlers
// import: the reset runs on the owner connection and must never ship in the production graph. Imported only
// by the seed registry (db/seed) and test suites; the reset also refuses outside dev/test.
import { eq, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { signEnvelope, signEvidence, signSigner } from "../../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_GAMMA } from "../../tenant/dev-store.ts";
import { assertOwnerHelperAllowed } from "../../tenant/owner-write.ts";
import { enterOwnerTenantScope, type DbTx } from "../../tenant/rls.ts";
import { sealedPdfSha256 } from "./evidence.ts";

/** Demo seed: one completed envelope with its signer and sealed evidence. Stable ids, idempotent. */
export async function seedSignatureFixtures(tx: DbTx, copropertyId: string): Promise<void> {
  await enterOwnerTenantScope(tx, copropertyId);
  const envelopeId = "e0000000-0000-4000-8000-000000000001";
  const signedAt = new Date("2026-12-01T15:00:00.000Z");
  const originalPdfSha256 = "c".repeat(64);
  const otpHash = "d".repeat(64);
  const ipHash = "e".repeat(64);
  const userAgentHash = "f".repeat(64);
  const sealedHash = sealedPdfSha256Of({ envelopeId, originalPdfSha256, otpHash, ipHash, userAgentHash, signedAt });
  await tx
    .insert(signEnvelope)
    .values({
      id: envelopeId,
      copropertyId,
      documentSha256: originalPdfSha256,
      status: "completed",
      signatureOrder: "sequential",
      expiresAt: new Date("2030-01-01T00:00:00.000Z"),
      createdBy: DEV_USER_GAMMA,
      sentAt: new Date("2026-12-01T14:00:00.000Z"),
      completedAt: signedAt,
    })
    .onConflictDoNothing();
  await tx
    .insert(signSigner)
    .values({
      copropertyId,
      envelopeId,
      personId: DEV_USER_GAMMA,
      orderIndex: 1,
      status: "signed",
      otpHash,
      otpExpiresAt: new Date("2026-12-01T15:10:00.000Z"),
      otpUsedAt: signedAt,
      signedAt,
      ipHash,
      userAgentHash,
      signatureKind: "typed",
    })
    .onConflictDoNothing();
  await tx
    .insert(signEvidence)
    .values({
      copropertyId,
      envelopeId,
      originalPdfSha256,
      sealedPdfSha256: sealedHash,
      sealedAt: signedAt,
    })
    .onConflictDoNothing();
}

/** Hash helper for the seed, so the demo evidence is internally consistent. */
function sealedPdfSha256Of(input: {
  envelopeId: string;
  originalPdfSha256: string;
  otpHash: string;
  ipHash: string;
  userAgentHash: string;
  signedAt: Date;
}): string {
  return sealedPdfSha256({
    envelopeId: input.envelopeId,
    originalPdfSha256: input.originalPdfSha256,
    signatures: [
      {
        otpHash: input.otpHash,
        ipHash: input.ipHash,
        userAgentHash: input.userAgentHash,
        signedAt: input.signedAt,
      },
    ],
  });
}

/** Dev and test only: clears the signature fixtures of coproperty A (owner connection, RLS scope set). */
export async function resetSignFixtures(): Promise<void> {
  assertOwnerHelperAllowed();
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
    for (const co of [DEV_COPROPERTY_A, DEV_COPROPERTY_B]) {
      await enterOwnerTenantScope(tx, co);
      await tx.delete(signEvidence).where(eq(signEvidence.copropertyId, co));
      await tx.delete(signSigner).where(eq(signSigner.copropertyId, co));
      await tx.delete(signEnvelope).where(eq(signEnvelope.copropertyId, co));
    }
  });
}
