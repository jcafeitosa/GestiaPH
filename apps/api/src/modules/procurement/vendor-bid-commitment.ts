// M43 bid commitment (CISO P1a). At submit, the application computes an HMAC-SHA256 over the canonical JSON of
// {amount_minor, bid_id, coproperty_id, currency, document_ref} and stores it in vendor_bids.bid_commitment in the same
// transaction as the sealed payload. At opening, the application unseals the payload and recomputes the HMAC; it passes
// that value to vendor_open_bid_countersigned, which compares it with the stored value. The application role cannot read the
// stored value (migration 0085), so a countersigner cannot copy it. A tampered row, or a direct owner write that changes
// the stored commitment, fails. assertBidCommitment (below) is the constant-time reference comparison used by the tests.
//
// Key. The HMAC key is derived from the seal master of the bid's own key_version with HKDF-SHA256:
//   salt = coproperty_id (per tenant), info = "m43-bid-commit:<key_version>" (the version is part of the info, as in the seal).
// A bid sealed under version N is verified with the master of version N, so a rotation keeps old commitments valid while the
// retired master stays configured (same rule as vendor_bids.sealed_payload_enc). The commitment key is never stored.
//
// The commitment binds the values to the bid and the coproperty. It does not replace the AEAD tag on the sealed payload:
// both must pass.
import { createHmac, hkdfSync, timingSafeEqual } from "node:crypto";
import { BidSealError, type BidSealKeyring, type SealedBidPayload } from "./vendor-bid-seal.ts";

const KEY_LENGTH = 32;
const COMMITMENT_PATTERN = /^[0-9a-f]{64}$/;

/** Identifies the bid the commitment is bound to. */
export type BidCommitmentContext = {
  copropertyId: string;
  bidId: string;
  keyVersion: number;
};

/** Canonical JSON: keys in lexicographic order, no whitespace, integers as plain numbers. Fixed key set. */
export function canonicalCommitmentJson(context: BidCommitmentContext, payload: SealedBidPayload): string {
  if (!Number.isSafeInteger(payload.amount_minor) || payload.amount_minor < 0) throw new BidSealError("malformed_payload");
  return JSON.stringify({
    amount_minor: payload.amount_minor,
    bid_id: context.bidId,
    coproperty_id: context.copropertyId,
    currency: payload.currency,
    document_ref: payload.document_ref,
  });
}

function commitmentKey(keyring: BidSealKeyring, copropertyId: string, keyVersion: number): Buffer {
  const master = keyring.masters.get(keyVersion);
  if (!master) throw new BidSealError("unknown_key_version");
  return Buffer.from(
    hkdfSync("sha256", master, Buffer.from(copropertyId, "utf8"), Buffer.from(`m43-bid-commit:${keyVersion}`, "utf8"), KEY_LENGTH),
  );
}

/** HMAC-SHA256 commitment of the payload, 64 hex characters. */
export function computeBidCommitment(keyring: BidSealKeyring, context: BidCommitmentContext, payload: SealedBidPayload): string {
  const key = commitmentKey(keyring, context.copropertyId, context.keyVersion);
  return createHmac("sha256", key).update(canonicalCommitmentJson(context, payload), "utf8").digest("hex");
}

/**
 * Compares the recomputed commitment with the stored one in constant time. Throws BidSealError("commitment_mismatch") when
 * they differ or the stored value is not a commitment at all. The message never carries either value.
 */
export function assertBidCommitment(
  keyring: BidSealKeyring,
  context: BidCommitmentContext,
  payload: SealedBidPayload,
  stored: string,
): string {
  const recomputed = computeBidCommitment(keyring, context, payload);
  if (!COMMITMENT_PATTERN.test(stored)) throw new BidSealError("commitment_mismatch");
  const a = Buffer.from(recomputed, "hex");
  const b = Buffer.from(stored, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new BidSealError("commitment_mismatch");
  return recomputed;
}
