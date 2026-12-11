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
