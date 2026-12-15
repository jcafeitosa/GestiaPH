import { describe, expect, spyOn, test } from "bun:test";
import { createApp } from "./app.ts";
import { probeProductionApp } from "../test/prod-child.ts";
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

describe("request id contract", () => {
  const boom = () =>
    createApp().get("/__rid_boom", () => {
      throw new Error("SELECT secret FROM tenant_keys");
    });

  test("a valid client id is the same in the 500 body, the header and the log line", async () => {
    const consoleError = spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await boom().handle(
        new Request("http://localhost/__rid_boom", { headers: { "x-request-id": "client-id-2026" } }),
      );
      const body = (await res.json()) as { request_id: string };
      expect(res.status).toBe(500);
      expect(res.headers.get("x-request-id")).toBe("client-id-2026");
      expect(body.request_id).toBe("client-id-2026");
      const logged = JSON.parse(String(consoleError.mock.calls[0]?.[0]));
      expect(logged.request_id).toBe("client-id-2026");
    } finally {
      consoleError.mockRestore();
    }
  });

  test("an unsafe client id is replaced by a generated id everywhere, and the value never appears", async () => {
    const consoleError = spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await boom().handle(
        new Request("http://localhost/__rid_boom", { headers: { "x-request-id": "ana@example.com" } }),
      );
      const text = await res.text();
      const body = JSON.parse(text);
      const header = res.headers.get("x-request-id") ?? "";
      expect(header).toMatch(/^[0-9a-f-]{36}$/);
      expect(body.request_id).toBe(header);
      const logLine = String(consoleError.mock.calls[0]?.[0]);
      expect(JSON.parse(logLine).request_id).toBe(header);
      expect(text).not.toContain("ana@example.com");
      expect(logLine).not.toContain("ana@example.com");
    } finally {
      consoleError.mockRestore();
    }
  });

  test("client ids of 8 and 64 characters are kept; 7 and 65 characters are replaced", async () => {
    const app = createApp();
    const cases: Array<[string, boolean]> = [
      ["a".repeat(7), false],
      ["a".repeat(8), true],
      ["a".repeat(64), true],
      ["a".repeat(65), false],
    ];
    for (const [id, kept] of cases) {
      const res = await app.handle(new Request("http://localhost/health", { headers: { "x-request-id": id } }));
      if (kept) expect(res.headers.get("x-request-id")).toBe(id);
      else expect(res.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
    }
  });

  test("a 404 carries the echoed header and the JSON contract, with no request_id in the body", async () => {
    const res = await createApp().handle(
      new Request("http://localhost/no-such-route", { headers: { "x-request-id": "client-id-404" } }),
    );
    expect(res.status).toBe(404);
    expect(res.headers.get("x-request-id")).toBe("client-id-404");
    expect(await res.json()).toEqual({ error: "not_found", message: "Recurso no encontrado." });
  });
});

describe("security headers (RF-172, #444)", () => {
  test("every response carries nosniff, frame denial and no-referrer", async () => {
    const app = createApp();
    for (const path of ["/health", "/no-such-route", "/v1"]) {
      const res = await app.handle(new Request(`http://localhost${path}`));
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      expect(res.headers.get("x-frame-options")).toBe("DENY");
      expect(res.headers.get("referrer-policy")).toBe("no-referrer");
      // HSTS is production-only (https there); the test runner is not production.
      expect(res.headers.get("strict-transport-security")).toBeNull();
    }
  });

  test("handler-returned Response objects carry the headers too", async () => {
    const app = createApp().get("/__headers", () =>
      Response.json({ error: "x", message: "y" }, { status: 418 }),
    );
    const res = await app.handle(new Request("http://localhost/__headers"));
    expect(res.status).toBe(418);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
  });
});

describe("origin gate for /v1 mutations (RF-172, #444)", () => {
  test("a state-changing call with an untrusted Origin is refused before routing", async () => {
    const res = await createApp().handle(
      new Request("http://localhost/v1/no-such-route", {
        method: "POST",
        headers: { origin: "https://evil.test", "content-type": "application/json" },
        body: "{}",
      }),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      error: "invalid_origin",
      message: "Origen no permitido para esta solicitud.",
    });
    // The early refusal short-circuits the header hooks: it must still carry the security headers and id.
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("x-request-id")).toBeTruthy();
  });

  test("the configured web origin passes the gate (and then routes normally)", async () => {
    const res = await createApp().handle(
      new Request("http://localhost/v1/no-such-route", {
        method: "POST",
        headers: { origin: "http://localhost:5173", "content-type": "application/json" },
        body: "{}",
      }),
    );
    expect(res.status).toBe(404);
  });

  test("non-browser calls without an Origin header pass the gate", async () => {
    const res = await createApp().handle(
      new Request("http://localhost/v1/no-such-route", { method: "POST", body: "{}" }),
    );
    expect(res.status).toBe(404);
  });

  test("safe methods are not gated", async () => {
    const res = await createApp().handle(
      new Request("http://localhost/v1/no-such-route", { headers: { origin: "https://evil.test" } }),
    );
    expect(res.status).toBe(404);
  });
});

describe("route list and docs surface (RF-171/RF-172, #443/#444)", () => {
  test("GET /v1 lists the generated routes in the test environment", async () => {
    const res = await createApp().handle(new Request("http://localhost/v1"));
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.tenant).toContain("GET /v1/session/memberships");
    expect(body.tenant).toContain("POST /v1/session/active-coproperty");
  });

  test("in production the OpenAPI docs and the route list stay hidden, with HSTS on", async () => {
    const res = await probeProductionApp({
      docs: { path: "/openapi/json" },
      root: { path: "/v1" },
    });
    expect(res.docs.status).toBe(404);
    expect(JSON.parse(res.docs.body).error).toBe("not_found");
    expect(Object.keys(JSON.parse(res.root.body) as object).sort()).toEqual(["docs", "epic", "name"]);
    expect(res.root.headers["strict-transport-security"]).toBe("max-age=31536000; includeSubDomains");
    expect(res.root.headers["x-content-type-options"]).toBe("nosniff");
  });
});
