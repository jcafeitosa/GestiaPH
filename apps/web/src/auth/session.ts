import { useQuery } from "@tanstack/react-query";
import { apiGetParsed } from "@/api/client";
import { membershipsListSchema } from "@gestiaph/contracts/session";
import { readDevUserId } from "@/api/dev-session";
import type { Role } from "@/features/types";
import { useActiveCopropertyId } from "./active-coproperty";
import { authClient } from "./client";
import { DEV_AUTH_BYPASS } from "./dev-auth";
import { esCO } from "@/locales/es-CO";

export type Membership = {
  coproperty_id: string;
  management_company_id: string;
  roles: Role[];
  coproperty_name?: string;
  /** Platform client-account status (RF-114): suspended/closing/closed block use of this coproperty. */
  account_status?: "provisioning" | "active" | "suspended" | "closing" | "closed";
};

/** Display name: the coproperty's name, or "Copropiedad " plus the first 8 id characters. */
export function copropertyLabel(m: Pick<Membership, "coproperty_id" | "coproperty_name">): string {
  const name = m.coproperty_name?.trim();
  return name ? name : `${esCO.shell.copropertyFallback} ${m.coproperty_id.slice(0, 8)}`;
}

type MembershipsResponse = { memberships: Membership[] };

/** Full /v1/session/memberships payload. `platform_roles` and `two_factor_enabled` came with CEO decision 2026-12-10. */
type SessionEnvelope = MembershipsResponse & {
  platform_roles?: string[];
  two_factor_enabled?: boolean;
};

/**
 * Identity the cached session data belongs to: the dev user under the bypass, else the Better Auth
 * user. Null while the session is unknown, so queries stay disabled instead of running anonymously.
 */
function useSessionIdentity(): string | null {
  const { data } = authClient.useSession();
  return DEV_AUTH_BYPASS ? readDevUserId() : (data?.user.id ?? null);
}

const selectMemberships = (envelope: SessionEnvelope): Membership[] => envelope.memberships;
const selectPlatformOperator = (envelope: SessionEnvelope): boolean =>
  envelope.platform_roles?.includes("platform_operator") === true;
const selectTwoFactorEnabled = (envelope: SessionEnvelope): boolean => envelope.two_factor_enabled === true;
const NO_PLATFORM_ROLES: string[] = [];
const selectPlatformRoles = (envelope: SessionEnvelope): string[] => envelope.platform_roles ?? NO_PLATFORM_ROLES;

/** One cached session read; the selectors below pick a field, so every consumer shares one request. */
function useSessionEnvelope<T>(select: (envelope: SessionEnvelope) => T) {
  const identity = useSessionIdentity();
  return useQuery({
    queryKey: ["session", "memberships", identity ?? ""] as const,
    enabled: identity !== null,
    queryFn: () => apiGetParsed("/v1/session/memberships", membershipsListSchema),
    select,
  });
}

/** Every coproperty the signed-in user belongs to, with their roles in each. */
export function useMemberships() {
  return useSessionEnvelope(selectMemberships);
}

/** Memberships plus the one matching the active coproperty (null when none matches). */
export function useActiveMembership() {
  const copropertyId = useActiveCopropertyId();
  const query = useMemberships();
  const memberships = query.data ?? [];
  const active = memberships.find((m) => m.coproperty_id === copropertyId) ?? null;
  return { ...query, memberships, active };
}

/**
 * Whether the signed-in user holds the platform_operator grant. Read from the session (CEO decision
 * 2026-12-10), so non-operators never send a request to /v1/platform.
 */
export function usePlatformOperator() {
  return useSessionEnvelope(selectPlatformOperator);
}

/** Every L0 platform role the signed-in user holds, read from the same session payload (no extra request). */
export function usePlatformRoles() {
  return useSessionEnvelope(selectPlatformRoles);
}

/** Whether the signed-in user has two-factor auth enabled. Platform routes require it (M2 D-2). */
export function usePlatformTwoFactor() {
  return useSessionEnvelope(selectTwoFactorEnabled);
}
