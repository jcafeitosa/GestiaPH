// Catálogo global de tipos de unidad (ADR-030 / M67 S2). Tabla unit_kind: no es dato de tenant, sin RLS.
// Los códigos y las etiquetas vienen de la base, sembrados por la migración 0040; el endpoint solo lee.
import { asc } from "drizzle-orm";
import { z } from "zod";
import { db } from "../../db/client.ts";
import { unitKinds } from "../../db/schema.ts";

export const unitKindSchema = z.object({
  code: z.string(),
  label: z.string(),
  domain: z.string(),
});

export const unitKindsResponseSchema = z.object({ kinds: z.array(unitKindSchema) });

export async function listUnitKinds(): Promise<z.infer<typeof unitKindsResponseSchema>> {
  const kinds = await db
    .select({ code: unitKinds.code, label: unitKinds.label, domain: unitKinds.domain })
    .from(unitKinds)
    .orderBy(asc(unitKinds.domain), asc(unitKinds.code));
  return { kinds };
}
