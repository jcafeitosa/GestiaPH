// M43 integrity audit of the opened bids (CEO condition 2). The database cannot recompute the bid commitment: the HMAC key is
// only in the API environment. So the audit runs in the application, on the owner connection (the one migrations use, not
// the gestiaph_app role): it reads bid_openings with the stored commitment (vendor_bids.bid_commitment is readable only by
// the owner), recomputes the HMAC with the app's key over the stored amount, currency and document reference, and compares.
//
// A divergence (a stored value changed after the opening, by an owner write or a restore) writes one access_audit_log row,
// vendor.bid.commitment_divergence, naming the bid id only, and logs a warning that carries no amount, reference or
// commitment. A missing key version is not a divergence: it throws (the audit fails closed, nothing is written for that bid).
//
// Run it from a scheduler or by hand, per coproperty:  bun run vendor:bid-integrity <coproperty-id>...  (exit 1 on divergence).
import { eq } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { bidOpenings, vendorBids } from "../../db/schema.ts";
import { env } from "../../env.ts";
import { copropertyCountryCode } from "../../tenant/country.ts";
import { enterOwnerTenantScope, type DbTx } from "../../tenant/rls.ts";
import { recordAccessAudit } from "../../tenant/audit.ts";
import { assertBidCommitment } from "./vendor-bid-commitment.ts";
import { BidSealError, loadBidSealKeyring, type BidSealKeyring } from "./vendor-bid-seal.ts";
import { logWarn } from "../../observability/logger.ts";

/** The audit action written for a stored opening whose values no longer match the commitment (CHECK in migration 0092). */
export const COMMITMENT_DIVERGENCE_ACTION = "vendor.bid.commitment_divergence";

/** The access_audit_log user of the integrity job: a system actor, not a person (the column has no FK to user). */
export const INTEGRITY_AUDIT_USER = "system:vendor-bid-integrity";

export type OpenedBidCheck = {
  /** Openings recomputed. */
  checked: number;
  /** Bid ids whose stored values do not match their commitment. Ids only: no values. */
  divergent: string[];
};

/**
 * Recomputes the commitment of every opening of one coproperty and compares it with the stored one. Runs in the caller's
 * transaction, which must be on the owner connection with the coproperty scope set (see verifyCoproperty). Each divergence
 * writes one audit row in that transaction and one warning.
 */
export async function verifyOpenedBids(tx: DbTx, copropertyId: string, keyring: BidSealKeyring): Promise<OpenedBidCheck> {
  const rows = await tx
    .select({
      bidId: bidOpenings.bidId,
      keyVersion: vendorBids.keyVersion,
      amountMinor: bidOpenings.amountMinor,
      currency: bidOpenings.currency,
      documentRef: bidOpenings.documentRef,
      commitment: bidOpenings.commitment,
    })
    .from(bidOpenings)
    .innerJoin(vendorBids, eq(vendorBids.id, bidOpenings.bidId))
    .where(eq(bidOpenings.copropertyId, copropertyId));

  const divergent: string[] = [];
  for (const row of rows) {
    try {
      assertBidCommitment(
        keyring,
        { copropertyId, bidId: row.bidId, keyVersion: row.keyVersion },
        { amount_minor: row.amountMinor, currency: row.currency, document_ref: row.documentRef },
        row.commitment,
      );
    } catch (err) {
      // Only a mismatch is a divergence. Any other failure (unknown key version) propagates: the audit does not guess.
      if (err instanceof BidSealError && err.reason === "commitment_mismatch") {
        divergent.push(row.bidId);
        continue;
      }
      throw err;
    }
  }

  for (const bidId of divergent) {
    await recordAccessAudit(tx, {
      userId: INTEGRITY_AUDIT_USER,
      copropertyId,
      countryCode: await copropertyCountryCode(tx, copropertyId),
      action: COMMITMENT_DIVERGENCE_ACTION,
      ip: null,
      details: { bid_id: bidId },
    });
    // The warning carries the bid id only: never the amount, the reference, the commitment or the key.
    logWarn("vendor_bid_commitment_divergence", { bidId });
  }
  return { checked: rows.length, divergent };
}

/** One coproperty, in its own owner transaction. The owner connection reads bid_commitment, which gestiaph_app cannot. */
export function verifyCoproperty(copropertyId: string, keyring: BidSealKeyring): Promise<OpenedBidCheck> {
  return db.transaction(async (tx) => {
    await enterOwnerTenantScope(tx, copropertyId);
    return verifyOpenedBids(tx, copropertyId, keyring);
  });
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

if (import.meta.main) {
  const copropertyIds = process.argv.slice(2);
  if (copropertyIds.length === 0 || !copropertyIds.every((id) => UUID_PATTERN.test(id))) {
    console.error("usage: vendor-bid-integrity <coproperty-id>...");
    process.exit(2);
  }
  const keyring = loadBidSealKeyring(env.VENDOR_BID_SEAL, env.NODE_ENV);
  let checked = 0;
  let divergent = 0;
  for (const copropertyId of copropertyIds) {
    const result = await verifyCoproperty(copropertyId, keyring);
    checked += result.checked;
    divergent += result.divergent.length;
  }
  // Counts only on stdout: the bid ids are in the audit trail, not in the job's output.
  console.log(JSON.stringify({ coproperties: copropertyIds.length, checked, divergent }));
  process.exit(divergent > 0 ? 1 : 0);
}
