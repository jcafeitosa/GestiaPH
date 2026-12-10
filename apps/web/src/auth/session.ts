import { useQuery } from "@tanstack/react-query";
import { ApiError, apiGet } from "@/api/client";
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
};

/** Display name: the coproperty's name, or "Copropiedad " plus the first 8 id characters. */
export function copropertyLabel(m: Pick<Membership, "coproperty_id" | "coproperty_name">): string {
  const name = m.coproperty_name?.trim();
  return name ? name : `${esCO.shell.copropertyFallback} ${m.coproperty_id.slice(0, 8)}`;
}

type MembershipsResponse = { memberships: Membership[] };

/**
 * Identity the cached session data belongs to: the dev user under the bypass, else the Better Auth
 * user. Null while the session is unknown, so queries stay disabled instead of running anonymously.
 */
function useSessionIdentity(): string | null {
  const { data } = authClient.useSession();
  return DEV_AUTH_BYPASS ? readDevUserId() : (data?.user.id ?? null);
}

/** Every coproperty the signed-in user belongs to, with their roles in each. */
export function useMemberships() {
  const identity = useSessionIdentity();
  return useQuery({
    queryKey: ["session", "memberships", identity ?? ""] as const,
    enabled: identity !== null,
    queryFn: async () =>
      (await apiGet<MembershipsResponse>("/v1/session/memberships")).memberships,
  });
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
 * Platform operator probe. The guard answers 403 `forbidden_role` to every signed-in
 * non-operator; 401 goes through the client's unauthorized handler and other failures propagate.
 */
export function usePlatformOperator() {
  const identity = useSessionIdentity();
  return useQuery({
    queryKey: ["session", "platform-operator", identity ?? ""] as const,
    enabled: identity !== null,
    queryFn: async () => {
      try {
        await apiGet("/v1/platform/coproperties?country_code=CO&limit=1");
        return true;
      } catch (err) {
        if (err instanceof ApiError && err.status === 403) return false;
        throw err;
      }
    },
  });
}
