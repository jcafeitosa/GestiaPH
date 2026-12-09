import { describe, expect, spyOn, test } from "bun:test";
import { resolve } from "node:path";
import { createApp } from "./app.ts";

const apiRoot = resolve(import.meta.dir, "..");
const envModule = resolve(import.meta.dir, "env.ts");

describe("global error handling", () => {
  test("a server fault returns a generic 500 and logs the cause server-side", async () => {
    const consoleError = spyOn(console, "error").mockImplementation(() => {});
    try {
      const app = createApp().get("/__boom", () => {
        throw new Error("SELECT secret FROM tenant_keys");
      });
      const res = await app.handle(new Request("http://localhost/__boom"));
      const text = await res.text();

      expect(res.status).toBe(500);
      expect(JSON.parse(text)).toEqual({
        error: "internal",
        message: "Ocurrió un error interno. Intenta de nuevo más tarde.",
      });
      expect(text).not.toContain("SELECT");
      expect(consoleError).toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  test("unknown routes keep Elysia's 404", async () => {
    const res = await createApp().handle(new Request("http://localhost/no-such-route"));
    expect(res.status).toBe(404);
  });
});

describe("CORS", () => {
  test("allows the configured web origin with credentials", async () => {
    const res = await createApp().handle(
      new Request("http://localhost/health", { headers: { origin: "http://localhost:5173" } }),
    );
    expect(res.headers.get("access-control-allow-origin")).toBe("http://localhost:5173");
    expect(res.headers.get("access-control-allow-credentials")).toBe("true");
  });

  test("does not grant a foreign origin", async () => {
    const res = await createApp().handle(
      new Request("http://localhost/health", { headers: { origin: "https://evil.test" } }),
    );
    expect(res.headers.get("access-control-allow-origin")).not.toBe("https://evil.test");
  });

  test("NODE_ENV=production without WEB_ORIGIN fails at boot", async () => {
    const env: Record<string, string> = { ...(process.env as Record<string, string>) };
    env.NODE_ENV = "production";
    env.WEB_ORIGIN = "";
    delete env.GESTIAPH_E0_DEV_AUTH;
    const proc = Bun.spawn([process.execPath, "-e", `await import(${JSON.stringify(envModule)})`], {
      cwd: apiRoot,
      env,
      stdout: "pipe",
      stderr: "pipe",
    });
    const [stderr, exitCode] = await Promise.all([new Response(proc.stderr).text(), proc.exited]);
    expect(exitCode).not.toBe(0);
    expect(stderr).toContain("WEB_ORIGIN is required outside NODE_ENV=development or test");
  });
});
