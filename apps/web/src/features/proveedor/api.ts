import { apiGet } from "@/api/client.ts";

/**
 * Public vendor bid lookup. The API has no 200 contract yet (it answers 404, 410 or 501),
 * so the payload stays `unknown` until the response shape is defined.
 */
export function fetchVendorBid(token: string): Promise<unknown> {
  return apiGet<unknown>(`/v1/public/vendor-bids/${encodeURIComponent(token)}`);
}
