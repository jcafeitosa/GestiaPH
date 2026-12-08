export const env = {
  DATABASE_URL: process.env.DATABASE_URL ?? "postgres://gestiaph:gestiaph@localhost:5432/gestiaph",
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL ?? "http://127.0.0.1:3000",
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET ?? "dev-secret-change-in-production-min-32-chars",
  WEB_ORIGIN: process.env.WEB_ORIGIN ?? "http://localhost:5173",
  GESTIAPH_E0_DEV_AUTH: process.env.GESTIAPH_E0_DEV_AUTH === "1",
  API_PUBLIC_URL: process.env.API_PUBLIC_URL ?? "",
  NODE_ENV: process.env.NODE_ENV ?? "development",
} as const;