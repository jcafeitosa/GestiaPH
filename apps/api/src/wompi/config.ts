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

export function loadWompiConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): WompiConfig | null {
  const publicKey = env.WOMPI_PUBLIC_KEY?.trim();
  const privateKey = env.WOMPI_PRIVATE_KEY?.trim();
  const integritySecret = env.WOMPI_INTEGRITY_SECRET?.trim();
  const eventsSecret = env.WOMPI_EVENTS_SECRET?.trim();
  if (!publicKey || !privateKey || !integritySecret || !eventsSecret) {
    return null;
  }
  const rawEnv = (env.WOMPI_ENV ?? "sandbox").trim().toLowerCase();
  const environment: WompiEnvironment =
    rawEnv === "production" ? "production" : "sandbox";
  return {
    environment,
    apiBaseUrl: wompiApiBaseUrl(environment),
    publicKey,
    privateKey,
    integritySecret,
    eventsSecret,
  };
}