import { z } from "zod";
import { apiGet, apiPatch, apiPost } from "@/api/client";
import {
  commonAreaSchema,
  commonAreasListSchema,
  reservationSchema,
  reservationsListSchema,
} from "@gestiaph/contracts/reservations";
import { workTaskSchema, workTasksListSchema } from "@gestiaph/contracts/workforce";

export type Reservation = z.infer<typeof reservationSchema>;
export type CommonArea = z.infer<typeof commonAreaSchema>;
export type WorkTask = z.infer<typeof workTaskSchema>;
export type WorkTaskStatus = WorkTask["status"];

/** Units are not in @gestiaph/contracts; shape follows GET /v1/units (directorio handler). */
const unitSchema = z.object({
  id: z.string(),
  copropertyId: z.string(),
  unitCode: z.string(),
  unitType: z.string(),
});

const unitsListSchema = z.object({ units: z.array(unitSchema) });

export type Unit = z.infer<typeof unitSchema>;

export type CreateReservationInput = {
  area_id: string;
  unit_id: string;
  starts_at: string;
  ends_at: string;
  guest_count: number;
  /** Required by the API only when the actor books for a unit they do not hold (RN-6). */
  motivo?: string;
};

export async function fetchReservations() {
  return reservationsListSchema.parse(await apiGet("/v1/reservations"));
}

export async function fetchCommonAreas() {
  return commonAreasListSchema.parse(await apiGet("/v1/common-areas"));
}

const UNITS_PAGE_SIZE = 100;

export async function fetchUnits() {
  const units: Unit[] = [];
  for (let offset = 0; ; offset += UNITS_PAGE_SIZE) {
    const page = unitsListSchema.parse(
      await apiGet(`/v1/units?limit=${UNITS_PAGE_SIZE}&offset=${offset}`),
    );
    units.push(...page.units);
    if (page.units.length < UNITS_PAGE_SIZE) return { units };
  }
}

export async function createReservation(input: CreateReservationInput): Promise<void> {
  await apiPost("/v1/reservations", input);
}

export async function fetchWorkTasks() {
  return workTasksListSchema.parse(await apiGet("/v1/workforce/tasks"));
}

export async function patchWorkTaskStatus(id: string, status: WorkTaskStatus): Promise<void> {
  await apiPatch(`/v1/workforce/tasks/${encodeURIComponent(id)}`, { status });
}
