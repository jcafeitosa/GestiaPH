import { describe, expect, spyOn, test } from "bun:test";
import { createApp } from "./app.ts";
import { httpRed } from "./observability/http.ts";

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
      const body = JSON.parse(text);
      expect(body.error).toBe("internal");
      expect(body.message).toBe("Ocurrió un error interno. Intenta de nuevo más tarde.");
      // The client can quote this id; it is the same one in the response header and in the error log.
      expect(body.request_id).toBe(res.headers.get("x-request-id") ?? "");
      expect(text).not.toContain("SELECT");
      const logged = JSON.parse(String(consoleError.mock.calls[0]?.[0]));
      expect(logged).toMatchObject({ level: "error", msg: "unhandled_error", request_id: body.request_id, method: "GET" });
    } finally {
      consoleError.mockRestore();
    }
  });

  test("unknown routes answer 404 with the JSON error contract and a request id", async () => {
    const res = await createApp().handle(new Request("http://localhost/no-such-route"));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "not_found", message: "Recurso no encontrado." });
    expect(res.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
  });

  test("the access log and RED record the real status of a handled error", async () => {
    const app = createApp().get("/__boom2", () => {
      throw new Error("x");
    });
    const before = httpRed.snapshot().find((r) => r.route === "/__boom2")?.errors ?? 0;
    const spy = spyOn(console, "error").mockImplementation(() => {});
    try {
      await app.handle(new Request("http://localhost/__boom2"));
      // onAfterResponse runs after the response is returned.
      await Bun.sleep(20);
    } finally {
      spy.mockRestore();
    }
    expect(httpRed.snapshot().find((r) => r.route === "/__boom2")?.errors).toBe(before + 1);
  });

  test("a plain client request id is echoed; an unsafe one is replaced", async () => {
    const ok = await createApp().handle(new Request("http://localhost/health", { headers: { "x-request-id": "client-req-12345" } }));
    expect(ok.headers.get("x-request-id")).toBe("client-req-12345");
    const bad = await createApp().handle(new Request("http://localhost/health", { headers: { "x-request-id": "ana@example.com" } }));
    expect(bad.headers.get("x-request-id")).not.toContain("@");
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
