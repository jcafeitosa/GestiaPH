import { z } from "zod";

export const monthCloseSchema = z.object({
  period: z.string(),
  coproperty_id: z.string().uuid(),
  bank_reconciled: z.boolean(),
  wompi_matched: z.boolean(),
  ledger_closed: z.boolean(),
});

/**
 * GET /v1/finance/month-close always answers 501 until bank reconciliation, Wompi matching and the ledger close
 * are persisted (M8/M9). The handler reads no query parameter, so the period is not checked.
 */
export const monthCloseNotImplementedSchema = z.object({
  error: z.literal("not_implemented"),
  message: z.string(),
});

/**
 * Every body GET /v1/finance/month-close can answer: the month-close success
 * shape once it is persisted, or the 501 not_implemented body it answers today
 * (#349). Clients parse this union instead of assuming success (or a throw).
 */
export const monthCloseResponseSchema = z.union([
  monthCloseSchema,
  monthCloseNotImplementedSchema,
]);
