// M43 key-check registry (CISO M3 §2). Each bid-seal master version has one HMAC key-check value, stored in
// vendor_bid_seal_keys (migration 0054). assertSealKeyring runs at boot (src/index.ts) before the server listens: a
// version seen for the first time registers its check; a later boot whose master gives another check fails with
// key_check_mismatch. A wrong master is then caught at startup, not at the first countersignature.
//
// Retired masters: the registry keeps every version it has seen and rows are never deleted from it. A master that
// leaves VENDOR_BID_SEAL_RETIRED_KEYS while any vendor_bids row still carries its version makes that row fail with
// unknown_key_version at countersignature (the bid stays sealed). The spec (M43 §5) states the rule.
import { eq } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { vendorBidSealKeys } from "../../db/schema.ts";
import { env } from "../../env.ts";
import { BidSealError, keyCheckValue, loadBidSealKeyring, type BidSealKeyring } from "./vendor-bid-seal.ts";

/** Where the per-version check values live. The Drizzle store below is the production one; tests use a Map. */
export interface SealKeyStore {
  /** The registered check of a version, or null when the version has none yet. */
  readCheck(keyVersion: number): Promise<string | null>;
  /** Registers the check of a version that has none. Registering the same value twice is harmless. */
  registerCheck(keyVersion: number, check: string): Promise<void>;
}

/**
 * Verifies every configured master against the registry. Registers the check of a version seen for the first time;
 * throws BidSealError("key_check_mismatch") when a registered check differs from the configured master's.
 */
export async function assertSealKeyring(keyring: BidSealKeyring, store: SealKeyStore): Promise<void> {
  for (const [keyVersion, master] of keyring.masters) {
    const expected = keyCheckValue(master, keyVersion);
    const registered = await store.readCheck(keyVersion);
    if (registered === null) {
      await store.registerCheck(keyVersion, expected);
      if ((await store.readCheck(keyVersion)) !== expected) throw new BidSealError("key_check_mismatch");
    } else if (registered !== expected) {
      throw new BidSealError("key_check_mismatch");
    }
  }
}

export const drizzleSealKeyStore: SealKeyStore = {
  async readCheck(keyVersion) {
    const [row] = await db
      .select({ keyCheck: vendorBidSealKeys.keyCheck })
      .from(vendorBidSealKeys)
      .where(eq(vendorBidSealKeys.keyVersion, keyVersion))
      .limit(1);
    return row?.keyCheck ?? null;
  },
  async registerCheck(keyVersion, check) {
    await db.insert(vendorBidSealKeys).values({ keyVersion, keyCheck: check }).onConflictDoNothing();
  },
};

/** Boot check (src/index.ts): loads the keyring from the environment and verifies it. Throws BidSealError on failure. */
export async function assertVendorSealKeyring(): Promise<void> {
  await assertSealKeyring(loadBidSealKeyring(env.VENDOR_BID_SEAL, env.NODE_ENV), drizzleSealKeyStore);
}
