import { env as runtimeEnv } from "../env.ts";

export type WompiEnvironment = "sandbox" | "production";

export type WompiConfig = {
  environment: WompiEnvironment;
  apiBaseUrl: string;
  publicKey: string;
  privateKey: string;
  integritySecret: string;
  eventsSecret: string;
};

export function wompiApiBaseUrl(environment: WompiEnvironment): string {
  return environment === "production"
    ? "https://production.wompi.co/v1"
    : "https://sandbox.wompi.co/v1";
}

export type WompiEnvSource = Partial<
  Record<"WOMPI_ENV" | "WOMPI_PUBLIC_KEY" | "WOMPI_PRIVATE_KEY" | "WOMPI_INTEGRITY_SECRET" | "WOMPI_EVENTS_SECRET", string | undefined>
>;

/**
 * Returns null when no Wompi keys are configured. With keys present, WOMPI_ENV is
 * mandatory and must be explicit: a missing or unknown value throws instead of
 * silently falling back to sandbox.
 */
export function loadWompiConfigFromEnv(
  source: WompiEnvSource = runtimeEnv.WOMPI,
): WompiConfig | null {
  const publicKey = source.WOMPI_PUBLIC_KEY?.trim();
  const privateKey = source.WOMPI_PRIVATE_KEY?.trim();
  const integritySecret = source.WOMPI_INTEGRITY_SECRET?.trim();
  const eventsSecret = source.WOMPI_EVENTS_SECRET?.trim();
  if (!publicKey || !privateKey || !integritySecret || !eventsSecret) {
    return null;
  }
  const rawEnv = source.WOMPI_ENV?.trim().toLowerCase();
  if (rawEnv !== "sandbox" && rawEnv !== "production") {
    throw new Error("WOMPI_ENV is required and must be 'sandbox' or 'production'");
  }
  const environment: WompiEnvironment = rawEnv;
  return {
    environment,
    apiBaseUrl: wompiApiBaseUrl(environment),
    publicKey,
    privateKey,
    integritySecret,
    eventsSecret,
  };
}
