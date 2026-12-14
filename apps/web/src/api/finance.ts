import { monthCloseResponseSchema } from "@gestiaph/contracts/finance";
import { apiGet } from "./client.ts";

export async function fetchMonthClose(period: string) {
  const raw = await apiGet(
    `/v1/finance/month-close?period=${encodeURIComponent(period)}`,
  );
  return monthCloseResponseSchema.parse(raw);
}
