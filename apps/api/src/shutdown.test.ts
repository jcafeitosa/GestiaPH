import { describe, expect, test } from "bun:test";
import { EventEmitter } from "node:events";
import { Elysia } from "elysia";
import { createApp } from "./app.ts";
import { createShutdown, installShutdownHandlers, type ShutdownDeps } from "./shutdown.ts";

function fakeDeps(overrides: Partial<ShutdownDeps> = {}) {
  const events: string[] = [];
  const logs: string[] = [];
  const exits: number[] = [];
  const deps: ShutdownDeps = {
    stopServer: async () => {
      events.push("stop");
    },
    closePool: async () => {
      events.push("close");
    },
    exit: (code) => {
      exits.push(code);
    },
    log: (message) => {
      logs.push(message);
    },
    timeoutMs: 1000,
    ...overrides,
  };
  return { deps, events, logs, exits };
}

describe("createShutdown", () => {
  test("runs once: repeated signals do not stop or close again and exit once", async () => {
    let stops = 0;
    let closes = 0;
    const { deps, exits } = fakeDeps({
      stopServer: async () => {
        stops += 1;
      },
      closePool: async () => {
        closes += 1;
      },
    });
    const shutdown = createShutdown(deps);

    const first = shutdown("SIGTERM");
    const second = shutdown("SIGINT");
    const third = shutdown("SIGTERM");

    expect(await Promise.all([first, second, third])).toEqual([0, 0, 0]);
    expect(stops).toBe(1);
    expect(closes).toBe(1);
    expect(exits).toEqual([0]);
  });

  test("order: stop starts first, the pool closes only after the drain resolves", async () => {
    const events: string[] = [];
    const { deps } = fakeDeps({
      stopServer: async () => {
        events.push("stop:start");
        await new Promise((resolve) => setTimeout(resolve, 30));
        events.push("stop:drained");
      },
      closePool: async () => {
        events.push("close");
      },
    });

    expect(await createShutdown(deps)("SIGTERM")).toBe(0);
    expect(events).toEqual(["stop:start", "stop:drained", "close"]);
  });

  test("timeout: a drain that never ends exits with 1 and still closes the pool", async () => {
    const events: string[] = [];
    const { deps, exits, logs } = fakeDeps({
      stopServer: () => new Promise<void>(() => {}),
      closePool: async () => {
        events.push("close");
      },
      timeoutMs: 20,
    });

    expect(await createShutdown(deps)("SIGTERM")).toBe(1);
    expect(exits).toEqual([1]);
    expect(events).toEqual(["close"]);
    expect(logs).toContain("shutdown_drain_timeout");
  });

  test("a failing stop exits with 1 and the pool is still closed", async () => {
    const events: string[] = [];
    const { deps, exits } = fakeDeps({
      stopServer: async () => {
        throw new Error("listener already closed");
      },
      closePool: async () => {
        events.push("close");
      },
    });

    expect(await createShutdown(deps)("SIGINT")).toBe(1);
    expect(exits).toEqual([1]);
    expect(events).toEqual(["close"]);
  });

  test("a failing pool close exits with 1", async () => {
    const { deps, exits, logs } = fakeDeps({
      closePool: async () => {
        throw new Error("connection reset");
      },
    });

    expect(await createShutdown(deps)("SIGTERM")).toBe(1);
    expect(exits).toEqual([1]);
    expect(logs).toContain("shutdown_pool_failed");
  });
  test("pending pool close is bounded by the same deadline", async () => {
    const { deps, exits } = fakeDeps({
      stopServer: async () => {},
      closePool: () => new Promise<void>(() => {}),
      timeoutMs: 20,
    });
    expect(await createShutdown(deps)("SIGTERM")).toBe(1);
    expect(exits).toEqual([1]);
  });

  test("a fatal rejection racing SIGTERM forces the shared shutdown result to 1", async () => {
    let resolveStop!: () => void;
    const { deps, exits } = fakeDeps({
      stopServer: () => new Promise<void>((resolve) => { resolveStop = resolve; }),
    });
    const shutdown = createShutdown(deps);
    const signalRun = shutdown("SIGTERM");
    const faultRun = shutdown("unhandledRejection", true);
    await Promise.resolve();
    resolveStop();
    expect(await Promise.all([signalRun, faultRun])).toEqual([1, 1]);
    expect(exits).toEqual([]);
  });
});

describe("installShutdownHandlers", () => {
  test("SIGTERM and SIGINT both reach the shutdown handler with their signal name", async () => {
    const source = new EventEmitter();
    const seen: string[] = [];
    installShutdownHandlers(async (signal) => {
      seen.push(signal);
      return 0;
    }, {
      on: (event, listener) => source.on(event, listener),
    });

    source.emit("SIGTERM");
    source.emit("SIGINT");
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(seen).toEqual(["SIGTERM", "SIGINT"]);
  });
});

describe("shutdown with a real HTTP request in flight", () => {
  test("the in-flight response completes and the pool closes only after the drain", async () => {
    const requestRelease = Promise.withResolvers<void>();
    const requestEntered = Promise.withResolvers<void>();
    const stopEntered = Promise.withResolvers<void>();
    const events: string[] = [];
    const app = new Elysia().get("/slow", async () => {
      requestEntered.resolve();
      await requestRelease.promise;
      return "ok";
    });
    // Always release/stop in finally so a failed assertion cannot leak the listener.
    try {
      app.listen({ port: 0, hostname: "127.0.0.1" });
      const port = app.server?.port;
      if (!port) throw new Error("ephemeral port was not assigned");

      const { deps, exits } = fakeDeps({
        stopServer: async () => {
          events.push("stop:start");
          stopEntered.resolve();
          await app.stop();
          events.push("stop:drained");
        },
        closePool: async () => {
          events.push("close");
        },
      });

      const responsePromise = fetch(`http://127.0.0.1:${port}/slow`);
      await requestEntered.promise;
      const shutdownPromise = createShutdown(deps)("SIGTERM");
      // Deterministic (no sleep): app.stop() cannot resolve while /slow is in flight,
      // so once stopServer has been entered, drained/close must not have happened yet.
      await stopEntered.promise;
      expect(events).toEqual(["stop:start"]);

      requestRelease.resolve();
      const response = await responsePromise;
      expect(response.status).toBe(200);
      expect(await response.text()).toBe("ok");
      expect(await shutdownPromise).toBe(0);
      expect(events).toEqual(["stop:start", "stop:drained", "close"]);
      expect(exits).toEqual([0]);
    } finally {
      requestRelease.resolve();
      await Promise.resolve()
        .then(() => app.stop())
        .catch(() => {});
    }
  });
});

describe("readiness while draining", () => {
  test("GET /health is not-ready (503 degraded) while draining, without touching the database", async () => {
    const app = createApp({ isDraining: () => true });
    const res = await app.handle(new Request("http://localhost/health"));
    expect(res.status).toBe(503);
    const body = (await res.json()) as { status: string };
    expect(body.status).toBe("degraded");
  });
});
