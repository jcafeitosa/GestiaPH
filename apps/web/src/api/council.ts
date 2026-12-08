import { councilDashboardSummarySchema } from "@gestiaph/contracts/council";
import { devAuthHeaders } from "./dev-session.ts";

export async function fetchCouncilDashboardSummary() {
  const res = await fetch("/v1/council/dashboard-summary", {
    headers: {
      Accept: "application/json",
      ...devAuthHeaders(),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const message =
      typeof body.message === "string"
        ? body.message
        : `HTTP ${res.status}`;
    throw new Error(message);
  }
  const json: unknown = await res.json();
  return councilDashboardSummarySchema.parse(json);
}