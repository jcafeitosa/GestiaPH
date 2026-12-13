// Client for the M18 move endpoints. Shapes come from @gestiaph/contracts/moves (single source with the API).
import { apiGetParsed, apiPost, apiPut } from "@/api/client.ts";
import {
  moveHeldUnitsResponseSchema,
  movePolicyResponseSchema,
  moveRequestApproveResponseSchema,
  moveRequestCreateResponseSchema,
  moveRequestDecisionResponseSchema,
  moveRequestListResponseSchema,
  type MoveHeldUnit,
  type MovePolicy,
  type MoveRequestRecord,
} from "@gestiaph/contracts/moves";

export type { MoveHeldUnit, MovePolicy, MoveRequestRecord };

export const mudanzasKeys = {
  requests: (copropertyId: string | null) => ["mudanzas", copropertyId, "requests"] as const,
  units: (copropertyId: string | null) => ["mudanzas", copropertyId, "units"] as const,
  policy: (copropertyId: string | null) => ["mudanzas", copropertyId, "policy"] as const,
};

export async function fetchMoveRequests(): Promise<MoveRequestRecord[]> {
  return (await apiGetParsed("/v1/move-requests", moveRequestListResponseSchema)).items;
}

export async function fetchHeldUnits(): Promise<MoveHeldUnit[]> {
  return (await apiGetParsed("/v1/move-requests/units", moveHeldUnitsResponseSchema)).items;
}

export type CreateMoveInput = {
  unitId: string;
  direction: "in" | "out";
  windowStart: string;
  windowEnd: string;
  companyName: string;
  vehiclePlate?: string;
};

export async function createMoveRequest(input: CreateMoveInput): Promise<MoveRequestRecord> {
  const raw = await apiPost<unknown>("/v1/move-requests", {
    ...input,
    vehiclePlate: input.vehiclePlate?.trim() ? input.vehiclePlate.trim() : null,
    clientEventId: crypto.randomUUID(),
  });
  return moveRequestCreateResponseSchema.parse(raw).move_request;
}

export async function approveMoveRequest(id: string) {
  const raw = await apiPost<unknown>(`/v1/move-requests/${id}/approve`);
  return moveRequestApproveResponseSchema.parse(raw);
}

export async function rejectMoveRequest(id: string, reason: string): Promise<MoveRequestRecord> {
  const raw = await apiPost<unknown>(`/v1/move-requests/${id}/reject`, { reason });
  return moveRequestDecisionResponseSchema.parse(raw).move_request;
}

export async function cancelMoveRequest(id: string): Promise<MoveRequestRecord> {
  const raw = await apiPost<unknown>(`/v1/move-requests/${id}/cancel`);
  return moveRequestDecisionResponseSchema.parse(raw).move_request;
}

export async function fetchMovePolicy(): Promise<MovePolicy> {
  return (await apiGetParsed("/v1/move-policy", movePolicyResponseSchema)).policy;
}

export type MovePolicyInput = {
  maxMovesPerDay: number | null;
  leadTimeDays: number | null;
  allowedStart: string | null;
  allowedEnd: string | null;
  blackoutDates: string[];
};

export async function putMovePolicy(input: MovePolicyInput): Promise<MovePolicy> {
  const raw = await apiPut<unknown>("/v1/move-policy", input);
  return movePolicyResponseSchema.parse(raw).policy;
}

/** Roles per action, mirroring move-rules.ts in the API (spec M18 §3). */
export const MOVE_REQUEST_ROLES = ["copropietario", "residente"] as const;
export const MOVE_DECIDE_ROLES = ["admin_ph"] as const;
export const MOVE_POLICY_READ_ROLES = [
  "admin_ph",
  "presidente_consejo",
  "consejero",
  "secretario_consejo",
  "tesorero_consejo",
] as const;

export function moveCapabilities(roles: readonly string[]) {
  const has = (allowed: readonly string[]) => roles.some((r) => allowed.includes(r));
  return {
    canRequest: has(MOVE_REQUEST_ROLES),
    canDecide: has(MOVE_DECIDE_ROLES),
    canReadPolicy: has(MOVE_POLICY_READ_ROLES),
    canWritePolicy: has(MOVE_DECIDE_ROLES),
  };
}
