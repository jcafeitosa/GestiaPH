import { env } from "../../env.ts";

// M43 real bid opening is a gated capability (spec §8 and §9, CEO 2026-12-11 condition B). The daily integrity job is
// the gate: production opens nothing until the job runs in the worker host. This module holds the two flags and the
// production cross-check; the defaults read env per call, so the suites can exercise every combination.
//
// The flags are opt-in strings ("1" on, "0" off, anything else unset):
//   VENDOR_BID_OPENING_ENABLED          opening routes (request and countersign). Off in production unless "1";
//                                      on in development/test unless "0", so local flows and suites keep working.
//   VENDOR_BID_INTEGRITY_JOB_ENABLED    starts the daily job in the worker host (src/worker.ts). Off everywhere unless "1".
//
// assertOpeningGate refuses a production boot that enables opening without the job host: the two flags travel together
// in deployment, and the gate is never silently open. The run-success evidence before flipping the flag stays
// operational (the worker logs one structured line per run; see docs/specs/modulos/M43-portal-proveedor.md §9).

export const OPENING_DISABLED = {
  error: "opening_disabled",
  message: "La apertura de propuestas no está habilitada en este entorno.",
} as const;

/** The variables the gate reads. env.ts is the only production reader of process.env; tests pass their own object. */
export type GateSource = {
  VENDOR_BID_OPENING_ENABLED?: string;
  VENDOR_BID_INTEGRITY_JOB_ENABLED?: string;
  NODE_ENV?: string;
};

/** The 503 both opening routes answer while the gate is closed, or null when they may run. */
export function openingDisabledResponse(enabled: boolean): Response | null {
  return enabled ? null : Response.json(OPENING_DISABLED, { status: 503 });
}

function isDevEnv(nodeEnv: string): boolean {
  return nodeEnv === "development" || nodeEnv === "test";
}

/** Opening routes: explicit flag wins; otherwise on in development/test and off in production. */
export function vendorBidOpeningEnabled(source: GateSource = env, nodeEnv: string = env.NODE_ENV): boolean {
  const raw = source.VENDOR_BID_OPENING_ENABLED?.trim();
  if (raw === "1") return true;
  if (raw === "0") return false;
  return isDevEnv(nodeEnv);
}

/** The daily integrity job in the worker host: explicit opt-in only. */
export function vendorBidIntegrityJobEnabled(source: GateSource = env): boolean {
  return source.VENDOR_BID_INTEGRITY_JOB_ENABLED?.trim() === "1";
}

/**
 * Production refusal: real opening cannot be enabled without the integrity job host. Outside production the gate is a
 * local convenience and no cross-check applies. The message names the variables, never a value.
 */
export function assertOpeningGate(source: GateSource = env, nodeEnv: string = env.NODE_ENV): void {
  if (nodeEnv !== "production") return;
  if (!vendorBidOpeningEnabled(source, nodeEnv)) return;
  if (vendorBidIntegrityJobEnabled(source)) return;
  throw new Error(
    "VENDOR_BID_OPENING_ENABLED=1 requires VENDOR_BID_INTEGRITY_JOB_ENABLED=1 in production: " +
      "the daily integrity job is the gate for real bid opening (M43 spec §8/§9)",
  );
}
