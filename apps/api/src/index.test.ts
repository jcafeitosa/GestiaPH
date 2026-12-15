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

  test("a timed-out probe gets its AbortSignal aborted so it can stop holding the connection (RF-173 P2-1)", async () => {
    let aborted = false;
    const result = await runProbe(
      (signal) =>
        new Promise<void>((_resolve, reject) => {
          signal.addEventListener(
            "abort",
            () => {
              aborted = true;
              reject(new Error("aborted"));
            },
            { once: true },
          );
        }),
      20,
    );
    expect(result).toBe("timeout");
    expect(aborted).toBe(true);
  });
});
