import { describe, expect, test } from "bun:test";
import { errorDetailEnabled, errorFields, logError, logLine } from "./logger.ts";
import { installProcessErrorHandlers } from "./process-errors.ts";

describe("logLine", () => {
  const now = new Date("2026-12-11T00:00:00.000Z");

  test("emits one JSON line with ts, level and msg", () => {
    const line = JSON.parse(logLine("error", "x_failed", { job: "j" }, now));
    expect(line).toEqual({ job: "j", ts: "2026-12-11T00:00:00.000Z", level: "error", msg: "x_failed" });
  });

  test("a field cannot overwrite level, msg or ts", () => {
    const line = JSON.parse(logLine("info", "real", { level: "debug", msg: "fake", ts: "0" }, now));
    expect(line.level).toBe("info");
    expect(line.msg).toBe("real");
    expect(line.ts).toBe("2026-12-11T00:00:00.000Z");
  });

  test("personal data in fields and in error text never reaches the line", () => {
    const err = new Error("failed for ana@example.com from 10.1.2.3 with Bearer abc.def.ghi");
    const text = logLine("error", "x", { email: "ana@example.com", ...errorFields(err, true) }, now);
    expect(text).not.toContain("ana@example.com");
    expect(text).not.toContain("10.1.2.3");
    expect(text).not.toContain("abc.def.ghi");
  });
});

describe("errorFields", () => {
  test("production default: class and machine code only, never message or stack", () => {
    const err = Object.assign(new Error("insert into people (name, document) values ('Ana Pérez', '1032456789')"), { code: "23505" });
    const f = errorFields(err, false);
    expect(f).toEqual({ error_name: "Error", error_code: "23505" });
    expect(JSON.stringify(f)).not.toContain("Ana");
    expect(JSON.stringify(f)).not.toContain("1032456789");
  });

  test("detail is on outside production, off in production, and LOG_ERROR_DETAIL overrides both", () => {
    expect(errorDetailEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(errorDetailEnabled({ NODE_ENV: "production" })).toBe(false);
    expect(errorDetailEnabled({ NODE_ENV: "production", LOG_ERROR_DETAIL: "1" })).toBe(true);
    expect(errorDetailEnabled({ NODE_ENV: "development", LOG_ERROR_DETAIL: "0" })).toBe(false);
  });

  test("with detail: name, redacted message and a short stack", () => {
    const f = errorFields(new TypeError("boom"), true);
    expect(f.error_name).toBe("TypeError");
    expect(f.error_message).toBe("boom");
    expect((f.error_stack ?? "").split("\n").length).toBeLessThanOrEqual(8);
  });

  test("a thrown non-Error is stringified and redacted (detail) or reduced to its class (production)", () => {
    expect(errorFields("bad ana@example.com", true)).toEqual({ error_name: "NonError", error_message: "bad [REDACTED]" });
    expect(errorFields("bad ana@example.com", false)).toEqual({ error_name: "NonError" });
  });
  test("APP_ENV=production redacts error text in emitted JSON without NODE_ENV", () => {
    const oldAppEnv = process.env.APP_ENV;
    const oldNodeEnv = process.env.NODE_ENV;
    process.env.APP_ENV = "production";
    delete process.env.NODE_ENV;
    const lines: string[] = [];
    const original = console.error;
    console.error = (line: string) => void lines.push(line);
    try {
      logError("shutdown_failed", {}, new Error("private driver detail"));
    } finally {
      console.error = original;
      if (oldAppEnv === undefined) delete process.env.APP_ENV;
      else process.env.APP_ENV = oldAppEnv;
      if (oldNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = oldNodeEnv;
    }
    const line = lines.at(0) ?? "";
    expect(JSON.parse(line).error_message).toBeUndefined();
    expect(line).not.toContain("private driver detail");
  });
});


describe("installProcessErrorHandlers", () => {
  function fake() {
    const handlers = new Map<string, (r: unknown) => void>();
    const proc = { on: (e: "uncaughtException" | "unhandledRejection", l: (r: unknown) => void) => void handlers.set(e, l) };
    return { handlers, proc };
  }
  const quiet = async (fn: () => void | Promise<void>) => {
    const orig = console.error;
    console.error = () => {};
    try {
      await fn();
    } finally {
      console.error = orig;
    }
  };

  test("registers both handlers; a fault is logged as one JSON line and exits 1, once", () => {
    const { handlers, proc } = fake();
    const codes: number[] = [];
    installProcessErrorHandlers(proc, (c) => codes.push(c));
    expect([...handlers.keys()].sort()).toEqual(["uncaughtException", "unhandledRejection"]);
    const lines: string[] = [];
    const orig = console.error;
    console.error = (l: string) => void lines.push(l);
    try {
      handlers.get("uncaughtException")!(new Error("late"));
      handlers.get("unhandledRejection")!(new Error("again"));
    } finally {
      console.error = orig;
    }
    expect(codes).toEqual([1]);
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]!).msg).toBe("uncaught_exception");
  });

  test("an unhandled rejection drains first and exits 1 even when the drain succeeds", async () => {
    const { handlers, proc } = fake();
    const events: string[] = [];
    installProcessErrorHandlers(proc, (c) => events.push(`exit:${c}`), async () => {
      events.push("drain");
    });
    await quiet(async () => {
      handlers.get("unhandledRejection")!(new Error("late"));
      await Bun.sleep(10);
    });
    expect(events).toEqual(["drain", "exit:1"]);
  });

  test("an uncaught exception exits at once, without draining", async () => {
    const { handlers, proc } = fake();
    const events: string[] = [];
    installProcessErrorHandlers(proc, (c) => events.push(`exit:${c}`), async () => {
      events.push("drain");
    });
    await quiet(() => handlers.get("uncaughtException")!(new Error("bad")));
    expect(events).toEqual(["exit:1"]);
  });

  test("the exit still happens when the drain throws", async () => {
    const { handlers, proc } = fake();
    const events: string[] = [];
    installProcessErrorHandlers(proc, (c) => events.push(`exit:${c}`), async () => {
      throw new Error("pool stuck");
    });
    await quiet(async () => {
      handlers.get("unhandledRejection")!(new Error("late"));
      await Bun.sleep(10);
    });
    expect(events).toEqual(["exit:1"]);
  });
  test("fatal logging serialization failure still exits 1", () => {
    const { handlers, proc } = fake();
    const exits: number[] = [];
    installProcessErrorHandlers(proc, (code) => exits.push(code));
    const original = console.error;
    console.error = () => { throw new Error("logger unavailable"); };
    try {
      handlers.get("uncaughtException")!(new Error("fatal"));
    } finally {
      console.error = original;
    }
    expect(exits).toEqual([1]);
  });
});
