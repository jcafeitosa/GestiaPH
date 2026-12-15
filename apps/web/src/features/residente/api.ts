import { z } from "zod";
import { pqrsDetailSchema, pqrsListSchema, pqrsSchema } from "@gestiaph/contracts/operations";
import { apiGet, apiGetParsed, apiPost, apiPostRaw } from "@/api/client.ts";

export const PQRS_TYPE_CODES = ["PQRS-PET", "PQRS-QUE", "PQRS-REC", "PQRS-DEN", "PQRS-ACC"] as const;
export type PqrsTypeCode = (typeof PQRS_TYPE_CODES)[number];

const commonAreaSchema = z.object({
  id: z.string(),
  name: z.string(),
  max_occupancy: z.number().int().positive(),
  approval_mode: z.enum(["auto", "manual"]),
});

const commonAreasListSchema = z.object({ items: z.array(commonAreaSchema) });

export type CommonArea = z.infer<typeof commonAreaSchema>;

export async function fetchCommonAreas(): Promise<CommonArea[]> {
  const raw = await apiGet("/v1/common-areas");
  return commonAreasListSchema.parse(raw).items;
}

export async function parseCreatedResidentePqrs(response: Response): Promise<number | null> {
  let body: unknown;
  try {
    body = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
  const result = pqrsDetailSchema.safeParse(body);
  return result.success ? result.data.pqrs.radicado_number : null;
}

export async function createResidentePqrs(
  input: { subject: string; typeCode: PqrsTypeCode },
): Promise<number | null> {
  const response = await apiPostRaw("/v1/pqrs", { subject: input.subject, type_code: input.typeCode });
  return parseCreatedResidentePqrs(response);
}

export type MyPqrs = z.infer<typeof pqrsSchema>;

/**
 * RF-115 (#387): the resident follows her own cases. GET /v1/pqrs is own-scoped for residente/
 * copropietario on the server (D-4), so this list only ever holds the caller's radicados.
 */
export async function fetchMyPqrs(): Promise<MyPqrs[]> {
  return (await apiGetParsed("/v1/pqrs", pqrsListSchema)).items;
}

/** The administration's final answer, when one exists; null while the case is still open. */
export function visiblePqrsAnswer(pqrs: Pick<MyPqrs, "answer_text">): string | null {
  const answer = pqrs.answer_text?.trim();
  return answer ? answer : null;
}

const myUnitSchema = z.object({ id: z.string(), unitCode: z.string(), unitType: z.string() });
const myUnitsListSchema = z.object({
  units: z.array(myUnitSchema),
  limit: z.number().int(),
  offset: z.number().int(),
});

export type MyUnit = z.infer<typeof myUnitSchema>;

/** Shape of one row of GET /v1/reservations/mine (operations store Reservation). */
const myReservationSchema = z.object({
  id: z.string(),
  area_id: z.string(),
  unit_id: z.string().nullable(),
  starts_at: z.string(),
  ends_at: z.string(),
  guest_count: z.number(),
  status: z.enum(["pending", "confirmed", "rejected", "cancelled"]),
});

export type MyReservation = z.infer<typeof myReservationSchema>;

const myReservationsListSchema = z.object({ items: z.array(myReservationSchema) });

/** Units linked to the signed-in residente/copropietario (GET /v1/units/mine). */
export async function fetchMyUnits(): Promise<MyUnit[]> {
  return myUnitsListSchema.parse(await apiGet("/v1/units/mine")).units;
}

/** Reservations of the units the resident holds (GET /v1/reservations/mine). */
export async function fetchMyReservations(): Promise<MyReservation[]> {
  return myReservationsListSchema.parse(await apiGet("/v1/reservations/mine")).items;
}

export type MyReservationInput = {
  area_id: string;
  unit_id: string;
  starts_at: string;
  ends_at: string;
  guest_count: number;
};

/** America/Bogota is UTC-05:00 year-round (no DST); same conversion as the admin form. */
export function toBogotaIso(localDateTime: string): string {
  return localDateTime + ":00-05:00";
}

export type ReservationFormValues = {
  areaId: string;
  unitId: string;
  startsAt: string;
  endsAt: string;
  guests: string;
};

/**
 * Pure resident form check. Returns an error key of residenteEs.reservas.errors, or the exact
 * POST /v1/reservations payload with Bogota offsets applied.
 */
export function buildReservationPayload(
  values: ReservationFormValues,
): { ok: true; payload: MyReservationInput } | { ok: false; error: "required_fields" | "invalid_range" | "invalid_guests" } {
  if (!values.areaId || !values.unitId || !values.startsAt || !values.endsAt) {
    return { ok: false, error: "required_fields" };
  }
  if (!(values.endsAt > values.startsAt)) return { ok: false, error: "invalid_range" };
  const guestCount = Number(values.guests);
  if (!Number.isInteger(guestCount) || guestCount < 1) return { ok: false, error: "invalid_guests" };
  return {
    ok: true,
    payload: {
      area_id: values.areaId,
      unit_id: values.unitId,
      starts_at: toBogotaIso(values.startsAt),
      ends_at: toBogotaIso(values.endsAt),
      guest_count: guestCount,
    },
  };
}

export async function createMyReservation(input: MyReservationInput): Promise<void> {
  await apiPost("/v1/reservations", input);
}
