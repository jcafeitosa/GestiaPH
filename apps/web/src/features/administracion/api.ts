import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPatch, apiPost, shouldRetryQuery } from "@/api/client.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import type { Role } from "@/features/types.ts";
import type { CreateInvitationBody } from "@gestiaph/contracts/tenant";

export type PqrsStatus = "open" | "in_progress" | "closed";
export type InvitableRole = CreateInvitationBody["roles"][number];

export interface Pqrs {
  id: string;
  copropertyId: string;
  radicado_number: number;
  subject: string;
  type_code: string;
  routed_to: "M5" | "M11" | "M21" | "M25" | "M33";
  status: PqrsStatus;
  created_at: string;
}

export interface SacTicket {
  id: string;
  copropertyId: string;
  tier: "L2";
  subject: string;
  status: "nuevo" | "en_proceso" | "pendiente_cliente" | "escalado" | "resuelto" | "cerrado";
}

export interface Invitation {
  id: string;
  email: string;
  roles: InvitableRole[];
  expires_at: string;
}

const PQRS_TRANSITIONS: Record<PqrsStatus, readonly PqrsStatus[]> = {
  open: ["in_progress", "closed"],
  in_progress: ["closed"],
  closed: [],
};

const PQRS_STATUS_ROLES: readonly Role[] = ["admin_ph", "staff"];

export function allowedPqrsTransitions(status: PqrsStatus): readonly PqrsStatus[] {
  return PQRS_TRANSITIONS[status];
}

export function canChangePqrsStatus(roles: readonly Role[] | undefined): boolean {
  return roles?.some((role) => PQRS_STATUS_ROLES.includes(role)) ?? false;
}

export function usePqrsList() {
  const copropertyId = useActiveCopropertyId();
  return useQuery({
    queryKey: ["administracion", copropertyId, "pqrs"],
    queryFn: () => apiGet<{ items: Pqrs[] }>("/v1/pqrs"),
    retry: shouldRetryQuery,
    enabled: copropertyId !== null,
  });
}

export function usePqrs(id: string) {
  const copropertyId = useActiveCopropertyId();
  return useQuery({
    queryKey: ["administracion", copropertyId, "pqrs", id],
    queryFn: () => apiGet<{ pqrs: Pqrs }>(`/v1/pqrs/${encodeURIComponent(id)}`),
    retry: shouldRetryQuery,
    enabled: copropertyId !== null,
  });
}

export function useSacTickets() {
  const copropertyId = useActiveCopropertyId();
  return useQuery({
    queryKey: ["administracion", copropertyId, "sac"],
    queryFn: () => apiGet<{ items: SacTicket[] }>("/v1/sac/tickets"),
    retry: shouldRetryQuery,
    enabled: copropertyId !== null,
  });
}

export function useCreatePqrs() {
  const copropertyId = useActiveCopropertyId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { subject: string; type_code: string }) =>
      apiPost<{ pqrs: Pqrs }>("/v1/pqrs", input),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["administracion", copropertyId, "pqrs"] }),
  });
}

export function useChangePqrsStatus(id: string) {
  const copropertyId = useActiveCopropertyId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (to_status: PqrsStatus) =>
      apiPatch<{ pqrs: Pqrs }>(`/v1/pqrs/${encodeURIComponent(id)}/status`, { to_status }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["administracion", copropertyId, "pqrs"] }),
  });
}

export function useCreateInvitation() {
  return useMutation({
    mutationFn: (input: { email: string; roles: InvitableRole[] }) =>
      apiPost<Invitation>("/v1/memberships/invitations", input),
  });
}
