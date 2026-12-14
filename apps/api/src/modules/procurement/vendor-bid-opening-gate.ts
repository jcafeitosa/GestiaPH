// M43 opening gate (CEO decision 2026-12-11, condition B; M43 spec §8 and §9).
//
// Real bid opening in production stays disabled until the daily integrity job is hosted in the worker and has run
// successfully at least once. The deployment enables it with VENDOR_BID_INTEGRITY_JOB_ENABLED=true only after that;
// this module is the single place that reads the flag, so the API routes and the docs cannot disagree.
//
// Fail closed: an unknown or unset NODE_ENV is treated as production, so a missing variable never opens the route.
// Development and test keep it open (the suites exercise the routes); an explicit "false"/"0" closes it anywhere.
export const VENDOR_BID_INTEGRITY_JOB_ENABLED = "VENDOR_BID_INTEGRITY_JOB_ENABLED";

export type BidOpeningGateReason =
  | "non_production"
  | "integrity_job_enabled"
  | "integrity_job_not_enabled"
  | "disabled_by_flag";

export type BidOpeningGate = {
  enabled: boolean;
  reason: BidOpeningGateReason;
};

export function bidOpeningGate(
  source: { NODE_ENV?: string; VENDOR_BID_INTEGRITY_JOB_ENABLED?: string } = process.env,
): BidOpeningGate {
  const flag = source.VENDOR_BID_INTEGRITY_JOB_ENABLED?.trim().toLowerCase();
  if (flag === "false" || flag === "0") return { enabled: false, reason: "disabled_by_flag" };
  const nodeEnv = source.NODE_ENV?.trim() || "production";
  if (nodeEnv !== "production") return { enabled: true, reason: "non_production" };
  return flag === "true" || flag === "1"
    ? { enabled: true, reason: "integrity_job_enabled" }
    : { enabled: false, reason: "integrity_job_not_enabled" };
}
