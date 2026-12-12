import { z } from "zod";
import { pqrsDetailSchema } from "@gestiaph/contracts/operations";
import { apiGet, apiPostRaw } from "@/api/client.ts";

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
