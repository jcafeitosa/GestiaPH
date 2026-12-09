import { describe, expect, spyOn, test } from "bun:test";
import { createApp } from "./app.ts";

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
});
