// Contrato en el borde: una respuesta 2xx que no coincide con el schema se registra y falla con estado de error, sin datos parciales.
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { createServer } from "node:net";
import { esCO } from "../locales/es-CO.ts";
import { guestPasswordSchema } from "@gestiaph/contracts/directorio";
import { apiGet, apiGetParsed, apiGetRaw, apiPostRaw, ApiError, errorMessage, errorReference, InvalidResponseError, setUnauthorizedHandler, clearUnauthorizedHandler, shouldRetryQuery } from "./client.ts";

// Bun has no localStorage; the active-coproperty helper reads it on every request. Installed for this file only (beforeAll).
const store = new Map<string, string>();
let priorLocalStorage: PropertyDescriptor | undefined;
let originalFetch: typeof fetch;
let originalError: typeof console.error;
beforeAll(() => {
  originalFetch = globalThis.fetch;
  originalError = console.error;
  priorLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
  });
});
afterAll(() => {
  if (priorLocalStorage) Object.defineProperty(globalThis, "localStorage", priorLocalStorage);
  else delete (globalThis as { localStorage?: unknown }).localStorage;
});

function mockJson(body: unknown, status = 200, headers?: Record<string, string>) {
  globalThis.fetch = (async () =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } })) as typeof fetch;
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  console.error = originalError;
});

const validGuest = {
  guest: {
    username: "gest",
    password: "abcdefgh1234",
    dateKey: "2026-12-10",
    validUntil: "2026-12-11T05:00:00.000Z",
    timeZone: "America/Bogota",
  },
};

describe("apiGetParsed", () => {
  test("returns the parsed body when it matches the contract", async () => {
    mockJson(validGuest);
    const data = await apiGetParsed("/v1/wifi/guest-password", guestPasswordSchema);
    expect(data.guest.username).toBe("gest");
  });

  test("throws InvalidResponseError, logs only route and paths, and is not retried", async () => {
    const logged: unknown[][] = [];
    try {
      console.error = (...args: unknown[]) => {
        logged.push(args);
      };
      mockJson({ guest: { ...validGuest.guest, username: "admin", password: "secret-value" } });

      const error = await apiGetParsed("/v1/wifi/guest-password?x=1", guestPasswordSchema).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(InvalidResponseError);
      expect((error as InvalidResponseError).path).toBe("/v1/wifi/guest-password");
      expect((error as InvalidResponseError).issues.some((i) => i.startsWith("guest.username"))).toBe(true);
      expect(logged.length).toBe(1);
      expect(JSON.stringify(logged)).not.toContain("secret-value");
      expect(JSON.stringify(logged)).not.toContain("admin");
      expect(shouldRetryQuery(0, error)).toBe(false);
    } finally {
      globalThis.fetch = originalFetch;
      console.error = originalError;
    }
  });
});

describe("API error reference", () => {
  test("prefers the response header and preserves the error body", async () => {
    const details = { error: "internal", request_id: "body-request-id" };
    mockJson(details, 500, { "x-request-id": "header-request-id" });

    const error = await apiGet("/v1/failure").catch((value: unknown) => value);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 500, code: "internal", details, requestId: "header-request-id" });
    expect(errorReference(error)).toBe("header-request-id");
  });

  test("falls back to the body if the header is unavailable or invalid", async () => {
    for (const headers of [undefined, { "x-request-id": "ana@example.com" }]) {
      mockJson({ request_id: "body-request-id" }, 500, headers);
      const error = await apiGet("/v1/failure").catch((value: unknown) => value);
      expect(errorReference(error)).toBe("body-request-id");
    }
  });

  test("captures a header from non-JSON errors", async () => {
    try {
      globalThis.fetch = (async () =>
        new Response("Bad Gateway", { status: 502, headers: { "x-request-id": "gateway-request-id" } })) as typeof fetch;
      const error = await apiGet("/v1/failure").catch((value: unknown) => value);
      expect(errorReference(error)).toBe("gateway-request-id");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test("omits invalid IDs and keeps specific errors focused on their message", async () => {
    mockJson({ request_id: "ana@example.com" }, 500);
    const error = await apiGet("/v1/failure").catch((value: unknown) => value);
    expect(errorReference(error)).toBeUndefined();

    const forbidden = new ApiError(403, undefined, undefined, "header-request-id");
    expect(forbidden.requestId).toBe("header-request-id");
    expect(errorReference(forbidden)).toBeUndefined();
  });
});

async function withLoopbackResponse<T>(response: Response, run: (url: string) => Promise<T>): Promise<T> {
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: () => response,
  });
  try {
    return await run(new URL("/v1/pqrs", server.url).href);
  } finally {
    await server.stop(true);
  }
}

describe("apiPostRaw loopback response boundary", () => {
  test("returns a real successful loopback Response without consuming its body", async () => {
    const payload = { pqrs: { id: "pqrs-synthetic-1", radicado_number: 47 } };

    await withLoopbackResponse(Response.json(payload, { status: 201 }), async (url) => {
      const response = await apiPostRaw(url, { subject: "Synthetic request" });

      expect(response).toBeInstanceOf(Response);
      expect(response.status).toBe(201);
      expect(await response.json()).toEqual(payload);
    });
  });

  test("preserves ApiError for a non-2xx loopback response", async () => {
    await withLoopbackResponse(Response.json({ error: "internal" }, { status: 500 }), async (url) => {
      const error = await apiPostRaw(url, { subject: "Synthetic request" }).catch((value: unknown) => value);

      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({ status: 500, code: "internal" });
    });
  });

  test("reports a real pre-response loopback transport failure", async () => {
    const server = createServer((socket) => socket.destroy());

    try {
      const listening = Promise.withResolvers<void>();
      server.once("error", listening.reject);
      server.listen(0, "127.0.0.1", listening.resolve);
      await listening.promise;

      const address = server.address();
      if (!address || typeof address === "string") throw new Error("Loopback listener has no TCP address");
      const url = `http://127.0.0.1:${address.port}/v1/pqrs`;
      const error = await apiPostRaw(url, { subject: "Synthetic request" }).catch((value: unknown) => value);

      expect(error).toBeInstanceOf(TypeError);
      expect(error).toMatchObject({ name: "NetworkError", message: "network_error" });
    } finally {
      if (server.listening) {
        const closed = Promise.withResolvers<void>();
        server.close((error) => (error ? closed.reject(error) : closed.resolve()));
        await closed.promise;
      }
    }
  });
});

describe("unauthorized handler (401)", () => {
  afterEach(() => {
    clearUnauthorizedHandler();
  });

  test("runs the registered handler on 401 and still throws ApiError", async () => {
    let calls = 0;
    setUnauthorizedHandler(() => {
      calls += 1;
    });
    mockJson({ error: "unauthenticated" }, 401);
    let caught: unknown;
    try {
      await apiGet("/v1/session/memberships");
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(401);
    expect(calls).toBe(1);
  });

  test("skipUnauthorizedHandler suppresses the handler but still throws", async () => {
    let calls = 0;
    setUnauthorizedHandler(() => {
      calls += 1;
    });
    mockJson({ error: "unauthenticated" }, 401);
    let caught: unknown;
    try {
      await apiGet("/v1/session/memberships", { skipUnauthorizedHandler: true });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(401);
    expect(calls).toBe(0);
  });

  test("apiGetRaw runs the handler on 401 too", async () => {
    let calls = 0;
    setUnauthorizedHandler(() => {
      calls += 1;
    });
    mockJson({ error: "unauthenticated" }, 401);
    let caught: unknown;
    try {
      await apiGetRaw("/v1/session/memberships");
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(401);
    expect(calls).toBe(1);
  });
});

describe("unauthorized handler (401) against a real loopback server (#374)", () => {
  afterEach(() => {
    clearUnauthorizedHandler();
  });

  // RF-102: the 401 coverage above stubs fetch; this one lets a real HTTP server answer.
  test("runs the handler when the server really answers 401", async () => {
    let calls = 0;
    setUnauthorizedHandler(() => {
      calls += 1;
    });
    await withLoopbackResponse(Response.json({ error: "unauthenticated" }, { status: 401 }), async (url) => {
      const error = await apiGet(url).catch((value: unknown) => value);
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(401);
    });
    expect(calls).toBe(1);
  });

  test("skipUnauthorizedHandler suppresses the handler on a real 401 too", async () => {
    let calls = 0;
    setUnauthorizedHandler(() => {
      calls += 1;
    });
    await withLoopbackResponse(Response.json({ error: "unauthenticated" }, { status: 401 }), async (url) => {
      const error = await apiGet(url, { skipUnauthorizedHandler: true }).catch((value: unknown) => value);
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(401);
    });
    expect(calls).toBe(0);
  });
});

describe("dev auth headers by build mode (#458)", () => {
  test("does not send the dev identity header outside a dev build", async () => {
    // bun test is not a dev build (DEV_AUTH_BYPASS is false), the production-like mode for
    // the build-time guard in client.ts: even with a dev user stored, no header goes out.
    let sentHeaders: { [key: string]: string } | undefined;
    globalThis.fetch = (async (_input: unknown, init?: { headers?: { [key: string]: string } }) => {
      sentHeaders = init?.headers;
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;
    try {
      localStorage.setItem("gestiaph_dev_user_id", "dev-user-from-storage");
      await apiGet("/v1/pqrs");
    } finally {
      localStorage.removeItem("gestiaph_dev_user_id");
      globalThis.fetch = originalFetch;
    }
    expect(sentHeaders).toMatchObject({ Accept: "application/json" });
    expect(sentHeaders).not.toHaveProperty("X-Dev-User-Id");
  });
});

describe("API error messages", () => {
  test("uses status fallbacks when there is no recognized error code", () => {
    expect(errorMessage(new ApiError(401, "unknown"))).toBe(esCO.errors.status[401]);
    expect(errorMessage(new ApiError(500))).toBe(esCO.errors.server);
    expect(errorMessage(new ApiError(599, "unknown"))).toBe(esCO.errors.server);
    expect(errorMessage(new ApiError(501))).toBe(esCO.errors.status[501]);
    expect(errorMessage(new ApiError(503, "wompi_not_configured"))).toBe(esCO.errors.codes.wompi_not_configured);
  });

  test("distinguishes offline and failed connections without labeling unrelated errors as network failures", async () => {
    const online = Object.getOwnPropertyDescriptor(navigator, "onLine");
    try {
      globalThis.fetch = (async () => {
        throw new TypeError("Failed to fetch");
      }) as typeof fetch;
      for (const isOnline of [false, true]) {
        Object.defineProperty(navigator, "onLine", { configurable: true, value: isOnline });
        const error = await apiGet("/v1/failure").catch((value: unknown) => value);
        expect(errorMessage(error)).toBe(isOnline ? esCO.errors.network : esCO.errors.offline);
        expect(errorReference(error)).toBeUndefined();
      }
      expect(errorMessage(new TypeError("A programming error"))).toBe(esCO.common.genericError);
    } finally {
      globalThis.fetch = originalFetch;
      if (online) Object.defineProperty(navigator, "onLine", online);
      else Reflect.deleteProperty(navigator, "onLine");
    }
  });
});
