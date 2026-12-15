import { myAccountResponseSchema, type AccountStatement } from "@gestiaph/contracts/finance";
import { apiGet } from "@/api/client.ts";

export type { AccountStatement };

/** GET /v1/billing/my-account: statement of every unit of the signed-in resident. */
export async function fetchMyAccount(): Promise<AccountStatement[]> {
  const raw = await apiGet("/v1/billing/my-account");
  return myAccountResponseSchema.parse(raw).units;
}
