import { z } from "zod";

export const activeCopropertyBodySchema = z.object({
  coproperty_id: z.string().trim().uuid({ version: "v4" }),
});

export type ActiveCopropertyBody = z.infer<typeof activeCopropertyBodySchema>;
