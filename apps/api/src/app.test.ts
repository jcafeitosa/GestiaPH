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

describe("M43 bid-opening gate (#556)", () => {
  const BID = "0b1c2d3e-4f50-4617-8899-aabbccddeeff";
  const opening = (route: string) =>
    new Request(`http://localhost/v1/vendor-bids/${BID}/${route}`, { method: "POST" });

  test("closed: both opening routes answer 503 before any auth or work", async () => {
    const app = createApp({ bidOpeningEnabled: false });
    for (const route of ["opening", "opening/countersign"]) {
      const res = await app.handle(opening(route));
      expect(res.status).toBe(503);
      expect(await res.json()).toMatchObject({ error: "vendor_bid_opening_disabled" });
    }
  });

  test("closed: the read-only lists are not gated", async () => {
    const app = createApp({ bidOpeningEnabled: false });
    for (const query of ["", "?status=opened", "?status=pending_opening"]) {
      const res = await app.handle(new Request(`http://localhost/v1/vendor-bids${query}`));
      expect(res.status).not.toBe(503);
    }
  });

  test("open: the opening routes reach the handler (auth answers, not the gate)", async () => {
    const app = createApp({ bidOpeningEnabled: true });
    for (const route of ["opening", "opening/countersign"]) {
      const res = await app.handle(opening(route));
      expect(res.status).not.toBe(503);
    }
  });
});
