import { env } from "./env.ts";

export function createHealthBody() {
  return {
    status: "ok",
    service: "gestiaph-api",
    version: env.GESTIAPH_VERSION,
  } as const;
}

/**
 * A probe receives the deadline signal: when the deadline fires runProbe aborts it, so a probe holding a
 * pooled connection can stop instead of running to completion in the background (RF-173 P2-1). Database
 * probes also bound the statement server-side (statement_timeout), which frees the connection even when the
 * client cannot cancel an in-flight query.
 */
export type HealthProbe = (signal: AbortSignal) => Promise<void>;
export type HealthCheckResult = "ok" | "error" | "timeout";

/** Runs one probe with a deadline. A probe that does not answer in time counts as "timeout", never "ok". */
export async function runProbe(probe: HealthProbe, timeoutMs = 1000): Promise<HealthCheckResult> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<HealthCheckResult>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve("timeout");
    }, timeoutMs);
  });
  const outcome = Promise.resolve()
    .then(() => probe(controller.signal))
    .then(
      (): HealthCheckResult => "ok",
      (): HealthCheckResult => "error",
    );
  try {
    return await Promise.race([outcome, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Readiness body with dependency checks (PLAT-22). Redis and MQTT are reported as "not_configured"
 * until their clients exist in apps/api. Status is "degraded" when any configured check fails.
 */
export async function createReadinessBody(probes: { database: HealthProbe }): Promise<{
  status: "ok" | "degraded";
  service: "gestiaph-api";
  version: string;
  checks: { database: HealthCheckResult; redis: "not_configured"; mqtt: "not_configured" };
}> {
  const database = await runProbe(probes.database);
  const healthy = database === "ok";
  return {
    status: healthy ? "ok" : "degraded",
    service: "gestiaph-api",
    version: env.GESTIAPH_VERSION,
    checks: { database, redis: "not_configured", mqtt: "not_configured" },
  };
}
