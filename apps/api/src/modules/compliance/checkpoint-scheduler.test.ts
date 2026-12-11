// M34-1 checkpoint scheduling configuration: off without a URL, and a misconfigured URL or interval stops the boot.
import { describe, expect, test } from "bun:test";
import { checkpointScheduleFromEnv, startAuditCheckpointing } from "./checkpoint-scheduler.ts";

describe("M34-1 checkpoint schedule", () => {
  test("off when AUDIT_CHECKPOINT_URL is not set: no error, no schedule, no timer", () => {
    expect(checkpointScheduleFromEnv({})).toBeNull();
    const stop = startAuditCheckpointing({}, {
      listCopropertyIds: async () => {
        throw new Error("must not run");
      },
      runTenant: async () => {
        throw new Error("must not run");
      },
      log: () => {},
    });
    expect(typeof stop).toBe("function");
    stop();
  });

  test("a URL without a positive interval fails at boot", () => {
    expect(() => checkpointScheduleFromEnv({ AUDIT_CHECKPOINT_URL: "https://sink.example/cp" })).toThrow(/audit_checkpoint_interval_invalid/);
    expect(() => checkpointScheduleFromEnv({ AUDIT_CHECKPOINT_URL: "https://sink.example/cp", AUDIT_CHECKPOINT_INTERVAL_MIN: "0" })).toThrow(/audit_checkpoint_interval_invalid/);
    expect(() => checkpointScheduleFromEnv({ AUDIT_CHECKPOINT_URL: "https://sink.example/cp", AUDIT_CHECKPOINT_INTERVAL_MIN: "soon" })).toThrow(/audit_checkpoint_interval_invalid/);
  });

  test("a URL with a valid interval but no AUDIT_CHAIN_HMAC_KEY fails at boot, before listen", () => {
    const env = { AUDIT_CHECKPOINT_URL: "https://checkpoints.example/cp", AUDIT_CHECKPOINT_INTERVAL_MIN: "5" };
    const runner = {
      listCopropertyIds: async () => [],
      runTenant: async () => {
        throw new Error("must not run");
      },
      log: () => {},
    };
    expect(() => startAuditCheckpointing(env, runner)).toThrow("audit_chain_key_missing");
  });

  test("a plain-http URL fails at boot", () => {
    expect(() => checkpointScheduleFromEnv({ AUDIT_CHECKPOINT_URL: "http://sink.example/cp", AUDIT_CHECKPOINT_INTERVAL_MIN: "15" })).toThrow(/audit_checkpoint_sink_insecure/);
  });

  test("a valid URL and interval give the schedule in milliseconds", () => {
    expect(checkpointScheduleFromEnv({ AUDIT_CHECKPOINT_URL: "https://sink.example/cp", AUDIT_CHECKPOINT_INTERVAL_MIN: "15" })).toEqual({
      url: "https://sink.example/cp",
      intervalMs: 15 * 60_000,
    });
  });
});
