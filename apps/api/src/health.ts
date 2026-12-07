export function createHealthBody() {
  return {
    status: "ok",
    service: "gestiaph-api",
    version: process.env.GESTIAPH_VERSION ?? "0.1.0",
  } as const;
}