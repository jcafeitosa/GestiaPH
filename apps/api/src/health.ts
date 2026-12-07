export function createHealthBody() {
  return {
    status: "ok",
    service: "mycondo-api",
    version: process.env.MYCONDO_VERSION ?? "0.1.0",
  } as const;
}