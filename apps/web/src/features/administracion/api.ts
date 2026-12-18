import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGetParsed, apiPatch, apiPost, shouldRetryQuery } from "@/api/client.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import type { Role } from "@/features/types.ts";
import type { BatchByUnitInvitationsResponse, CreateInvitationBody } from "@gestiaph/contracts/tenant";
import type { z } from "zod";
import { pqrsDetailSchema, pqrsListSchema, pqrsSchema, sacTicketSchema, sacTicketsListSchema } from "@gestiaph/contracts/operations";

export type PqrsStatus = "open" | "in_progress" | "closed";
export type InvitableRole = CreateInvitationBody["roles"][number];

/** Shapes come from the API contract, so the UI and the server cannot drift apart. */
export type Pqrs = z.infer<typeof pqrsSchema>;
export type SacTicket = z.infer<typeof sacTicketSchema>;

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
    queryFn: () => apiGetParsed("/v1/pqrs", pqrsListSchema),
    retry: shouldRetryQuery,
    enabled: copropertyId !== null,
  });
}

export function usePqrs(id: string) {
  const copropertyId = useActiveCopropertyId();
  return useQuery({
    queryKey: ["administracion", copropertyId, "pqrs", id],
    queryFn: () => apiGetParsed(`/v1/pqrs/${encodeURIComponent(id)}`, pqrsDetailSchema),
    retry: shouldRetryQuery,
    enabled: copropertyId !== null,
  });
}

export function useSacTickets() {
  const copropertyId = useActiveCopropertyId();
  return useQuery({
    queryKey: ["administracion", copropertyId, "sac"],
    queryFn: () => apiGetParsed("/v1/sac/tickets", sacTicketsListSchema),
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

export type BatchInvitationResult = BatchByUnitInvitationsResponse["results"][number];

/** RF-117 (#389): invite every active person of the chosen units in one call. */
export function useBatchInvitationsByUnit() {
  return useMutation({
    mutationFn: (unitIds: string[]) =>
      apiPost<BatchByUnitInvitationsResponse>("/v1/memberships/invitations/batch-by-unit", { unit_ids: unitIds }),
  });
}

/** Counts per outcome for the batch summary line; the server summary is authoritative, this mirrors it. */
export function summarizeBatchInvitations(results: readonly BatchInvitationResult[]): {
  invited: number;
  skipped: number;
  failed: number;
} {
  return {
    invited: results.filter((r) => r.outcome === "invited").length,
    skipped: results.filter((r) => r.outcome === "skipped").length,
    failed: results.filter((r) => r.outcome === "failed").length,
  };
}
