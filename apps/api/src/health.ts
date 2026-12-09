import { env } from "./env.ts";

export function createHealthBody() {
  return {
    status: "ok",
    service: "gestiaph-api",
    version: env.GESTIAPH_VERSION,
  } as const;
}