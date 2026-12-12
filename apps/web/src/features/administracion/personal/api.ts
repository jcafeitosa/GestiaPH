import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPatch, apiPost, shouldRetryQuery } from "@/api/client.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import {
  createStaffInputSchema,
  createStaffResponseSchema,
  staffCatalogResponseSchema,
  staffListResponseSchema,
  type CreateStaffInput,
  type CreateStaffResponse,
  type StaffAssignmentDto,
  type StaffCatalogDto,
  type StaffMemberDto,
  type StaffRowDto,
} from "@gestiaph/contracts/staff";

// Response shapes live in @gestiaph/contracts/staff; the API handlers are tested against the same schemas.
export type StaffRow = StaffRowDto;
export type StaffCatalog = StaffCatalogDto;
export type StaffMemberOption = Pick<StaffMemberDto, "id" | "fullName">;

const STAFF_PATH = "/v1/workforce/staff";

export function useStaffList() {
  const copropertyId = useActiveCopropertyId();
  return useQuery({
    queryKey: ["administracion", copropertyId, "personal"],
    queryFn: async () => staffListResponseSchema.parse(await apiGet(STAFF_PATH)),
    retry: shouldRetryQuery,
    enabled: copropertyId !== null,
  });
}

export function useStaffCatalog() {
  const copropertyId = useActiveCopropertyId();
  return useQuery({
    queryKey: ["administracion", copropertyId, "personal", "catalogo"],
    queryFn: async () => staffCatalogResponseSchema.parse(await apiGet("/v1/workforce/teams")),
    retry: shouldRetryQuery,
    enabled: copropertyId !== null,
  });
}

function useInvalidateStaff() {
  const copropertyId = useActiveCopropertyId();
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ["administracion", copropertyId, "personal"] });
}

/** One request: the member and, when the form carries one, its first assignment. Both are created or neither is. */
export function useCreateStaff() {
  const invalidate = useInvalidateStaff();
  return useMutation({
    mutationFn: async (input: CreateStaffInput): Promise<CreateStaffResponse> => {
      const body = createStaffInputSchema.parse(input);
      return createStaffResponseSchema.parse(await apiPost(STAFF_PATH, body));
    },
    onSuccess: () => invalidate(),
  });
}

export function useEndAssignment() {
  const invalidate = useInvalidateStaff();
  return useMutation({
    mutationFn: async ({
      staffId,
      assignment,
      validTo,
    }: {
      staffId: string;
      assignment: StaffAssignmentDto;
      validTo: string;
    }): Promise<void> => {
      const path = `${STAFF_PATH}/${encodeURIComponent(staffId)}/assignments/${encodeURIComponent(assignment.id)}`;
      await apiPatch(path, { validTo });
    },
    onSuccess: () => invalidate(),
  });
}
