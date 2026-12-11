// Test fixture for the M43 sealed payload: a fixed master key (version 1). Never used outside tests: production
// reads VENDOR_BID_SEAL_KEY through loadBidSealKeyring (vendor-bid-seal.ts).
import { loadBidSealKeyring, type BidSealKeyring } from "./vendor-bid-seal.ts";

export const FIXTURE_MASTER_KEY_V1 = Buffer.alloc(32, 7).toString("base64");

export function testBidSealKeyring(): BidSealKeyring {
  return loadBidSealKeyring({ VENDOR_BID_SEAL_KEY: FIXTURE_MASTER_KEY_V1 }, "test");
}
