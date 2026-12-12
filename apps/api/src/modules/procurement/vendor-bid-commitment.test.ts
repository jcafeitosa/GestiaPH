// M43 bid commitment (CISO P1a), pure: no database. The Postgres side (stored value, vendor_open_bid_countersigned re-check, audit) is in
// vendor-bid-seal-db.test.ts and vendor-open-bid-function.test.ts.
import { describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { assertBidCommitment, canonicalCommitmentJson, computeBidCommitment } from "./vendor-bid-commitment.ts";
import { BidSealError, loadBidSealKeyring, type BidSealKeyring } from "./vendor-bid-seal.ts";
import { FIXTURE_MASTER_KEY_V1, testBidSealKeyring } from "./vendor-bid-seal-fixture.ts";

const COPRO = randomUUID();
const BID = randomUUID();
const PAYLOAD = { amount_minor: 450_000_000, currency: "COP", document_ref: "COT-2026-014-A" };

/** Version 2 is the current master; version 1 is kept as a retired master, as a rotation does. */
const ROTATED: BidSealKeyring = loadBidSealKeyring(
  {
    VENDOR_BID_SEAL_KEY: Buffer.alloc(32, 9).toString("base64"),
    VENDOR_BID_SEAL_KEY_VERSION: "2",
    VENDOR_BID_SEAL_RETIRED_KEYS: `1:${FIXTURE_MASTER_KEY_V1}`,
  },
  "production",
);

describe("bid commitment (P1a)", () => {
  test("the canonical JSON has fixed, sorted keys and binds the bid and the coproperty", () => {
    const json = canonicalCommitmentJson({ copropertyId: COPRO, bidId: BID, keyVersion: 1 }, PAYLOAD);
    expect(json).toBe(
      `{"amount_minor":450000000,"bid_id":"${BID}","coproperty_id":"${COPRO}","currency":"COP","document_ref":"COT-2026-014-A"}`,
    );
  });

  test("the commitment is 64 lowercase hex characters and is deterministic for the same inputs", () => {
    const a = computeBidCommitment(testBidSealKeyring(), { copropertyId: COPRO, bidId: BID, keyVersion: 1 }, PAYLOAD);
    const b = computeBidCommitment(testBidSealKeyring(), { copropertyId: COPRO, bidId: BID, keyVersion: 1 }, PAYLOAD);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).toBe(b);
  });

  test("any change of amount, currency, document reference, bid or coproperty changes the commitment", () => {
    const base = computeBidCommitment(testBidSealKeyring(), { copropertyId: COPRO, bidId: BID, keyVersion: 1 }, PAYLOAD);
    const variants = [
      computeBidCommitment(testBidSealKeyring(), { copropertyId: COPRO, bidId: BID, keyVersion: 1 }, { ...PAYLOAD, amount_minor: 1 }),
      computeBidCommitment(testBidSealKeyring(), { copropertyId: COPRO, bidId: BID, keyVersion: 1 }, { ...PAYLOAD, currency: "USD" }),
      computeBidCommitment(testBidSealKeyring(), { copropertyId: COPRO, bidId: BID, keyVersion: 1 }, { ...PAYLOAD, document_ref: "X" }),
      computeBidCommitment(testBidSealKeyring(), { copropertyId: COPRO, bidId: randomUUID(), keyVersion: 1 }, PAYLOAD),
      computeBidCommitment(testBidSealKeyring(), { copropertyId: randomUUID(), bidId: BID, keyVersion: 1 }, PAYLOAD),
    ];
    for (const variant of variants) expect(variant).not.toBe(base);
  });

  test("a commitment verifies with the master of the row's own key version after rotation", () => {
    const sealedUnderV1 = computeBidCommitment(testBidSealKeyring(), { copropertyId: COPRO, bidId: BID, keyVersion: 1 }, PAYLOAD);
    // The row says version 1: the retired master still derives the same key, so it verifies.
    expect(assertBidCommitment(ROTATED, { copropertyId: COPRO, bidId: BID, keyVersion: 1 }, PAYLOAD, sealedUnderV1)).toBe(sealedUnderV1);
  });

  test("the same commitment does not verify under another key version (the version is part of the HKDF info)", () => {
    const sealedUnderV1 = computeBidCommitment(testBidSealKeyring(), { copropertyId: COPRO, bidId: BID, keyVersion: 1 }, PAYLOAD);
    // Claimed as version 2 (current master, different info): refused.
    expect(() => assertBidCommitment(ROTATED, { copropertyId: COPRO, bidId: BID, keyVersion: 2 }, PAYLOAD, sealedUnderV1)).toThrow(
      BidSealError,
    );
    try {
      assertBidCommitment(ROTATED, { copropertyId: COPRO, bidId: BID, keyVersion: 2 }, PAYLOAD, sealedUnderV1);
    } catch (err) {
      expect((err as BidSealError).reason).toBe("commitment_mismatch");
    }
  });

  test("a version the keyring does not hold is unknown_key_version, not a silent pass", () => {
    const stored = "a".repeat(64);
    expect(() => assertBidCommitment(ROTATED, { copropertyId: COPRO, bidId: BID, keyVersion: 7 }, PAYLOAD, stored)).toThrow(BidSealError);
    try {
      assertBidCommitment(ROTATED, { copropertyId: COPRO, bidId: BID, keyVersion: 7 }, PAYLOAD, stored);
    } catch (err) {
      expect((err as BidSealError).reason).toBe("unknown_key_version");
    }
  });

  test("values changed after submit are refused with commitment_mismatch, and the message carries neither value", () => {
    const stored = computeBidCommitment(testBidSealKeyring(), { copropertyId: COPRO, bidId: BID, keyVersion: 1 }, PAYLOAD);
    const changed = { ...PAYLOAD, document_ref: "COT-OTRA" };
    let caught: unknown;
    try {
      assertBidCommitment(testBidSealKeyring(), { copropertyId: COPRO, bidId: BID, keyVersion: 1 }, changed, stored);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(BidSealError);
    expect((caught as BidSealError).reason).toBe("commitment_mismatch");
    expect(String((caught as Error).message)).not.toContain("COT-OTRA");
    expect(String((caught as Error).message)).not.toContain(stored);
  });

  test("a stored value that is not a commitment at all is refused", () => {
    expect(() => assertBidCommitment(testBidSealKeyring(), { copropertyId: COPRO, bidId: BID, keyVersion: 1 }, PAYLOAD, "not-hex")).toThrow(
      BidSealError,
    );
  });
});
