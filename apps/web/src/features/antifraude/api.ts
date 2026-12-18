// Client for the M53 fraud-hold endpoints. Shapes come from @gestiaph/contracts/fraud (single source with the API).
import { apiGetParsed, apiPost } from "@/api/client.ts";
import {
  fraudHoldSchema,
  fraudHoldsListSchema,
  type FraudHold,
} from "@gestiaph/contracts/fraud";

export type { FraudHold };

export const antifraudeKeys = {
  holds: (copropertyId: string | null) => ["antifraude", copropertyId, "holds"] as const,
};

export async function fetchFraudHolds(): Promise<FraudHold[]> {
  return (await apiGetParsed("/v1/fraud/holds", fraudHoldsListSchema)).items;
}

export async function releaseFraudHold(hold: FraudHold): Promise<FraudHold> {
  const raw = await apiPost<unknown>(`/v1/fraud/holds/${hold.id}/release`, {
    council_approval_id: hold.council_approval_id,
  });
  return fraudHoldSchema.parse(raw);
}

export async function rejectFraudHold(id: string, reason: string): Promise<FraudHold> {
  const raw = await apiPost<unknown>(`/v1/fraud/holds/${id}/reject`, { reason });
  return fraudHoldSchema.parse(raw);
}

/** Roles per action, mirroring policy.ts in the API (spec M53 §3.1 / N-9). */
export const FRAUD_READ_ROLES = [
  "admin_ph",
  "director",
  "accountant",
  "revisor_fiscal",
  "presidente_consejo",
  "tesorero_consejo",
  "consejero",
  "secretario_consejo",
] as const;
export const FRAUD_RELEASE_ROLES = ["presidente_consejo", "tesorero_consejo", "consejero"] as const;
export const FRAUD_REJECT_ROLES = ["director", "presidente_consejo", "tesorero_consejo"] as const;

export function fraudCapabilities(roles: readonly string[]) {
  const has = (allowed: readonly string[]) => roles.some((r) => allowed.includes(r));
  return {
    canRead: has(FRAUD_READ_ROLES),
    canRelease: has(FRAUD_RELEASE_ROLES),
    canReject: has(FRAUD_REJECT_ROLES),
  };
}
