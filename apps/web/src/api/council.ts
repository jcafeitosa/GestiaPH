import { councilDashboardSummarySchema } from "@gestiaph/contracts/council";
import { apiGet } from "./client.ts";

export async function fetchCouncilDashboardSummary() {
  const raw = await apiGet("/v1/council/dashboard-summary");
  return councilDashboardSummarySchema.parse(raw);
}
