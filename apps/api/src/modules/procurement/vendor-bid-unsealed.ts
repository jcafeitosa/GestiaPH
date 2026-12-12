// M43 countersignature values (CEO condition 3). The amount, currency, document reference and commitment that
// vendor_open_bid_countersigned receives are an UnsealedBid. It is built only by unsealedBid(), which the unseal step
// calls with the result of openBidPayload (vendor-bid-use-cases.ts, revealSealedBid). Nothing else in the repo builds one:
// the request body, the countersign input and the sealed row's columns carry no amount, currency or reference.
//
// Type guard: the brand is a symbol this module does not export, so an object literal cannot be typed as UnsealedBid
// (vendor-bid-unsealed.test.ts holds the @ts-expect-error that tsc checks). The source guard in that test fails if a
// second call site of unsealedBid() appears.
import type { SealedBidPayload } from "./vendor-bid-seal.ts";

declare const unsealedBrand: unique symbol;

export type UnsealedBid = {
  readonly amountMinor: number;
  readonly currency: string;
  readonly documentRef: string;
  /** The commitment recomputed from the unsealed values; the repository passes it to vendor_open_bid_countersigned. */
  readonly commitment: string;
  readonly [unsealedBrand]: true;
};

/** The one constructor of UnsealedBid: from the payload the seal opened, and the commitment computed over that payload. */
export function unsealedBid(payload: SealedBidPayload, commitment: string): UnsealedBid {
  return {
    amountMinor: payload.amount_minor,
    currency: payload.currency,
    documentRef: payload.document_ref,
    commitment,
  } as UnsealedBid;
}
