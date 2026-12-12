import { z } from "zod";

/** The one error body every route returns: a snake_case machine code and a Spanish (Colombia) message. */
export const errorBodySchema = z.object({
  error: z.string().regex(/^[a-z][a-z0-9_]*$/),
  message: z.string().optional(),
});
export type ErrorBody = z.infer<typeof errorBodySchema>;
