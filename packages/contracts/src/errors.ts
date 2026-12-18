import { z } from "zod";

/**
 * The one error body every route returns (RF-168, #440): a snake_case machine code and a Spanish
 * (Colombia) message. Formal delimitation of the formats that exist in the API:
 * - Canonical client errors: `{ error, message }` (tenant/errors.ts `errorResponse` and inline literals).
 * - Allowed extras after `error` and `message`, never instead of them: `request_id` on 500 and MCP/agent
 *   bodies (same id as the `x-request-id` header), and domain fields such as spatial `reason`/`constraint`.
 * - Provider webhooks (LiveKit, Wompi) also answer `{ error, message }`; their callers ignore the body but
 *   the shape stays uniform. Plain-text bodies exist only outside the API contract: GET /metrics.
 * The schema keeps `message` optional for source compatibility; presence is enforced for literal bodies by
 * the static scan in apps/api/src/openapi/error-format.test.ts and at runtime by the route suites.
 */
export const errorBodySchema = z.object({
  error: z.string().regex(/^[a-z][a-z0-9_]*$/),
  message: z.string().optional(),
});
export type ErrorBody = z.infer<typeof errorBodySchema>;
