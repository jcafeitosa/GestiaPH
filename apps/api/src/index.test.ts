import { describe, expect, test } from "bun:test";
import { createHealthBody, createReadinessBody, runProbe } from "./health.ts";

describe("createHealthBody", () => {
  test("returns stable service identity", () => {
    expect(createHealthBody()).toMatchObject({
      status: "ok",
      service: "gestiaph-api",
    });
  });
});
describe("createReadinessBody", () => {
  test("reports ok when the database probe answers", async () => {
    const body = await createReadinessBody({ database: async () => {} });
    expect(body).toMatchObject({ status: "ok", checks: { database: "ok", redis: "not_configured", mqtt: "not_configured" } });
  });

  test("reports degraded when the database probe throws", async () => {
    const body = await createReadinessBody({
      database: async () => {
        throw new Error("connection refused");
      },
    });
    expect(body).toMatchObject({ status: "degraded", checks: { database: "error" } });
  });

  test("a probe that never answers is a timeout, not ok", async () => {
    const result = await runProbe(() => new Promise<void>(() => {}), 20);
    expect(result).toBe("timeout");
  });
});
