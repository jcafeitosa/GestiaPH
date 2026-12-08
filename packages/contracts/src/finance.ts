import { z } from "zod";

export const monthCloseSchema = z.object({
  period: z.string(),
  coproperty_id: z.string().uuid(),
  bank_reconciled: z.boolean(),
  wompi_matched: z.boolean(),
  ledger_closed: z.boolean(),
});