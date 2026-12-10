import { z } from "zod";
import { apiGet, apiPost } from "@/api/client.ts";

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

export async function createResidentePqrs(input: { subject: string; typeCode: PqrsTypeCode }): Promise<void> {
  await apiPost("/v1/pqrs", { subject: input.subject, type_code: input.typeCode });
}
