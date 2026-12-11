import { describe, expect, test } from "bun:test";
import { createGestiaPHApiClient, GestiaPHApiError, isOrganizationId } from "./client.ts";

const ORG_A = "3f2b8c1e-9d4a-4b6e-8f10-2a7c5d9e1b30";
const ORG_B = "7a1d0e42-6c3b-4f8a-9e21-5b4d8c2f7a91";
const BASE = "https://api.gestiaph.test";
const TOKEN = "test-user-token";

interface Call {
  url: string;
  init: RequestInit;
}

/** Injected fetch: records calls and replies with the scripted responses in order. */
function scriptedFetch(responses: Array<Response | Error | ((signal: AbortSignal) => Promise<Response>)>) {
  const calls: Call[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init: init ?? {} });
    const next = responses.shift();
    if (next === undefined) throw new Error("no scripted response left");
    if (next instanceof Error) throw next;
    if (typeof next === "function") return next(init?.signal as AbortSignal);
    return next;
  }) as unknown as typeof fetch;
  return { fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function headerOf(call: Call, name: string): string | null {
  return new Headers(call.init.headers).get(name);
}

describe("organization scoping and headers", () => {
  test("sends the token and the organization id in X-Coproperty-Id", async () => {
    const { fetchImpl, calls } = scriptedFetch([json({ ok: true })]);
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl });

    await client.request({ organizationId: ORG_A, method: "GET", path: "/v1/tenant/ping" });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/tenant/ping`);
    expect(headerOf(calls[0]!, "Authorization")).toBe(`Bearer ${TOKEN}`);
    expect(headerOf(calls[0]!, "X-Coproperty-Id")).toBe(ORG_A);
    expect(headerOf(calls[0]!, "Accept")).toBe("application/json");
  });

  test("each call carries only the organization it names", async () => {
    const { fetchImpl, calls } = scriptedFetch([json({}), json({})]);
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl });

    await client.request({ organizationId: ORG_A, method: "GET", path: "/v1/pqrs" });
    await client.request({ organizationId: ORG_B, method: "GET", path: "/v1/pqrs" });

    expect(headerOf(calls[0]!, "X-Coproperty-Id")).toBe(ORG_A);
    expect(headerOf(calls[1]!, "X-Coproperty-Id")).toBe(ORG_B);
  });

  test("rejects a missing or malformed organization id before any fetch", async () => {
    const { fetchImpl, calls } = scriptedFetch([]);
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl });

    for (const organizationId of ["", "*", "org.>", "not-a-uuid", ORG_A.toUpperCase().replace("-4", "-1"), `${ORG_A} `]) {
      await expect(
        client.request({ organizationId, method: "GET", path: "/v1/pqrs" }),
      ).rejects.toThrow("organizationId must be a UUID v4");
    }
    expect(calls).toHaveLength(0);
  });

  test("isOrganizationId accepts UUID v4 only", () => {
    expect(isOrganizationId(ORG_A)).toBe(true);
    expect(isOrganizationId("3f2b8c1e-9d4a-1b6e-8f10-2a7c5d9e1b30")).toBe(false);
    expect(isOrganizationId(undefined)).toBe(false);
  });
});

describe("path and origin safety", () => {
  test("rejects absolute URLs and protocol-relative paths so the token stays on the base origin", async () => {
    const { fetchImpl, calls } = scriptedFetch([]);
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl });

    for (const path of ["https://evil.test/steal", "//evil.test/steal", "v1/pqrs", "/v1\\..\\x"]) {
      await expect(client.request({ organizationId: ORG_A, method: "GET", path })).rejects.toThrow();
    }
    expect(calls).toHaveLength(0);
  });

  test("baseUrl must be an origin without path, query or fragment", () => {
    expect(() => createGestiaPHApiClient({ baseUrl: `${BASE}/api`, token: TOKEN })).toThrow("origin");
    expect(() => createGestiaPHApiClient({ baseUrl: `${BASE}?x=1`, token: TOKEN })).toThrow("origin");
    expect(() => createGestiaPHApiClient({ baseUrl: "ftp://api.test", token: TOKEN })).toThrow("http");
  });

  test("token must be a non-empty value without whitespace", () => {
    expect(() => createGestiaPHApiClient({ baseUrl: BASE, token: "" })).toThrow("token");
    expect(() => createGestiaPHApiClient({ baseUrl: BASE, token: "a b" })).toThrow("token");
  });
});

describe("body and timeout", () => {
  test("serializes a JSON body with Content-Type", async () => {
    const { fetchImpl, calls } = scriptedFetch([json({ id: "1" }, 201)]);
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl });

    await client.request({ organizationId: ORG_A, method: "POST", path: "/v1/pqrs", body: { asunto: "ruido" } });

    expect(calls[0]?.init.body).toBe(JSON.stringify({ asunto: "ruido" }));
    expect(headerOf(calls[0]!, "Content-Type")).toBe("application/json");
  });

  test("attaches an AbortSignal timeout to every request", async () => {
    const { fetchImpl, calls } = scriptedFetch([json({})]);
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl });

    await client.request({ organizationId: ORG_A, method: "GET", path: "/v1/pqrs" });

    expect(calls[0]?.init.signal).toBeInstanceOf(AbortSignal);
  });

  test("a request that exceeds the timeout fails with code timeout", async () => {
    const hanging = (signal: AbortSignal) =>
      new Promise<Response>((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason));
      });
    const { fetchImpl } = scriptedFetch([hanging]);
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl, timeoutMs: 5 });

    const error = await client
      .request({ organizationId: ORG_A, method: "GET", path: "/v1/pqrs" })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(GestiaPHApiError);
    expect((error as GestiaPHApiError).code).toBe("timeout");
  });

  test("204 responses resolve to undefined", async () => {
    const { fetchImpl } = scriptedFetch([new Response(null, { status: 204 })]);
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl });

    await expect(client.request({ organizationId: ORG_A, method: "DELETE", path: "/v1/pqrs/1" })).resolves.toBeUndefined();
  });
});

describe("retries", () => {
  test("POST is never retried, even on 503", async () => {
    const { fetchImpl, calls } = scriptedFetch([json({ error: "down" }, 503), json({ id: "1" }, 201)]);
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl, retryDelayMs: 0 });

    await expect(
      client.request({ organizationId: ORG_A, method: "POST", path: "/v1/pqrs", body: {} }),
    ).rejects.toBeInstanceOf(GestiaPHApiError);
    expect(calls).toHaveLength(1);
  });

  test("POST is never retried on network errors", async () => {
    const { fetchImpl, calls } = scriptedFetch([new TypeError("socket reset"), json({})]);
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl, retryDelayMs: 0 });

    await expect(
      client.request({ organizationId: ORG_A, method: "POST", path: "/v1/pqrs", body: {} }),
    ).rejects.toMatchObject({ code: "network_error" });
    expect(calls).toHaveLength(1);
  });

  test("GET is retried on 503 and succeeds on the next attempt", async () => {
    const { fetchImpl, calls } = scriptedFetch([json({}, 503), json({ items: [] })]);
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl, retryDelayMs: 0 });

    await expect(client.request({ organizationId: ORG_A, method: "GET", path: "/v1/pqrs" })).resolves.toEqual({
      items: [],
    });
    expect(calls).toHaveLength(2);
    expect(headerOf(calls[1]!, "X-Coproperty-Id")).toBe(ORG_A);
  });

  test("GET stops after maxIdempotentAttempts on network errors", async () => {
    const { fetchImpl, calls } = scriptedFetch([
      new TypeError("reset"),
      new TypeError("reset"),
      new TypeError("reset"),
    ]);
    const client = createGestiaPHApiClient({
      baseUrl: BASE,
      token: TOKEN,
      fetch: fetchImpl,
      retryDelayMs: 0,
      maxIdempotentAttempts: 3,
    });

    await expect(client.request({ organizationId: ORG_A, method: "GET", path: "/v1/pqrs" })).rejects.toMatchObject({
      code: "network_error",
    });
    expect(calls).toHaveLength(3);
  });

  test("a 4xx on GET is not retried", async () => {
    const { fetchImpl, calls } = scriptedFetch([json({ error: { code: "forbiddenCoproperty" } }, 403), json({})]);
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl, retryDelayMs: 0 });

    await expect(client.request({ organizationId: ORG_A, method: "GET", path: "/v1/pqrs" })).rejects.toMatchObject({
      status: 403,
      code: "forbiddenCoproperty",
    });
    expect(calls).toHaveLength(1);
  });
});

describe("errors", () => {
  test("error messages and codes never include the token or the response body", async () => {
    const { fetchImpl } = scriptedFetch([json({ error: "bad", secret: "do-not-leak" }, 400)]);
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl });

    const error = (await client
      .request({ organizationId: ORG_A, method: "GET", path: "/v1/pqrs" })
      .catch((e: unknown) => e)) as GestiaPHApiError;

    expect(error.code).toBe("bad");
    expect(error.message).not.toContain(TOKEN);
    expect(error.message).not.toContain("do-not-leak");
  });

  test("falls back to http_<status> when the body has no error code", async () => {
    const { fetchImpl } = scriptedFetch([new Response("<html>", { status: 500 })]);
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl });

    await expect(client.request({ organizationId: ORG_A, method: "GET", path: "/v1/pqrs" })).rejects.toMatchObject({
      status: 500,
      code: "http_500",
    });
  });

  test("invalid JSON on success is reported as invalid_json", async () => {
    const { fetchImpl } = scriptedFetch([new Response("not json", { status: 200 })]);
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl });

    await expect(client.request({ organizationId: ORG_A, method: "GET", path: "/v1/pqrs" })).rejects.toMatchObject({
      code: "invalid_json",
    });
  });
});

describe("redirects fail closed", () => {
  const EVIL = "https://evil.test/collect";

  /**
   * Fake fetch that mimics the redirect modes of the real fetch: "follow" follows the
   * Location header (and records the hop, with its headers), "error" rejects with a TypeError.
   */
  function redirectingFetch(status: number, location: string) {
    const hops: Call[] = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      hops.push({ url, init: init ?? {} });
      if (init?.redirect === "error") throw new TypeError("redirect mode error");
      if (hops.length > 1) return new Response("{}", { status: 200 });
      return new Response(null, { status, headers: { location } });
    }) as unknown as typeof fetch;
    return { fetchImpl, hops };
  }

  test("requests use redirect: error so the org header is never replayed to another host", async () => {
    const { fetchImpl, hops } = redirectingFetch(302, EVIL);
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl, retryDelayMs: 0 });

    await expect(client.request({ organizationId: ORG_A, method: "GET", path: "/v1/pqrs" })).rejects.toBeInstanceOf(
      GestiaPHApiError,
    );

    expect(hops.every((hop) => hop.init.redirect === "error")).toBe(true);
    expect(hops.some((hop) => hop.url.startsWith("https://evil.test"))).toBe(false);
    expect(hops.every((hop) => headerOf(hop, "X-Coproperty-Id") === ORG_A)).toBe(true);
  });

  test("a 3xx that reaches the client is rejected and the redirect is not followed", async () => {
    // Simulates a fetch that ignores redirect: "error" and hands back the 3xx (defense in depth).
    const hops: Call[] = [];
    const lenient = (async (input: RequestInfo | URL, init?: RequestInit) => {
      hops.push({ url: String(input), init: init ?? {} });
      return new Response(null, { status: 307, headers: { location: EVIL } });
    }) as unknown as typeof fetch;
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: lenient, retryDelayMs: 0 });

    await expect(client.request({ organizationId: ORG_A, method: "GET", path: "/v1/pqrs" })).rejects.toMatchObject({
      status: 307,
      code: "redirect_not_allowed",
    });
    expect(hops).toHaveLength(1);
    expect(hops[0]?.url.startsWith(BASE)).toBe(true);
  });

  test("a POST that is redirected fails closed without a second attempt", async () => {
    const { fetchImpl, hops } = redirectingFetch(308, EVIL);
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl, retryDelayMs: 0 });

    await expect(
      client.request({ organizationId: ORG_A, method: "POST", path: "/v1/pqrs", body: { asunto: "x" } }),
    ).rejects.toMatchObject({ code: "network_error" });
    expect(hops).toHaveLength(1);
    expect(hops.some((hop) => hop.url.startsWith("https://evil.test"))).toBe(false);
  });
});

describe("the token never appears in errors", () => {
  /** Checks message, own fields, JSON and string forms of an error for the token. */
  function expectNoToken(error: unknown): void {
    expect(error).toBeInstanceOf(Error);
    const err = error as Error & Record<string, unknown>;
    expect(err.message).not.toContain(TOKEN);
    expect(String(err)).not.toContain(TOKEN);
    expect(JSON.stringify(err)).not.toContain(TOKEN);
    for (const name of Object.getOwnPropertyNames(err)) {
      expect(JSON.stringify(err[name] ?? null)).not.toContain(TOKEN);
    }
  }

  async function captureError(promise: Promise<unknown>): Promise<unknown> {
    return promise.then(
      () => {
        throw new Error("expected the request to fail");
      },
      (e: unknown) => e,
    );
  }

  test("network failure that echoes the header is not propagated", async () => {
    const fetchImpl = (async () => {
      throw new TypeError(`fetch failed while sending Authorization: Bearer ${TOKEN}`);
    }) as unknown as typeof fetch;
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl, retryDelayMs: 0 });

    const error = await captureError(client.request({ organizationId: ORG_A, method: "POST", path: "/v1/pqrs", body: {} }));
    expect(error).toMatchObject({ code: "network_error" });
    expectNoToken(error);
  });

  test("timeout error path carries no token", async () => {
    const hanging = (signal: AbortSignal) =>
      new Promise<Response>((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason));
      });
    const fetchImpl = (async (_input: RequestInfo | URL, init?: RequestInit) => hanging(init?.signal as AbortSignal)) as unknown as typeof fetch;
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl, timeoutMs: 5 });

    const error = await captureError(client.request({ organizationId: ORG_A, method: "GET", path: "/v1/pqrs" }));
    expect(error).toMatchObject({ code: "timeout" });
    expectNoToken(error);
  });

  test("HTTP error whose body echoes the token in the error code is not used as the code", async () => {
    const fetchImpl = (async () => json({ error: `Bearer ${TOKEN}` }, 401)) as unknown as typeof fetch;
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl });

    const error = await captureError(client.request({ organizationId: ORG_A, method: "GET", path: "/v1/pqrs" }));
    expect(error).toMatchObject({ status: 401, code: "http_401" });
    expectNoToken(error);
  });

  test("nested error.code echoing the token falls back to the status code", async () => {
    const fetchImpl = (async () => json({ error: { code: `Bearer ${TOKEN}` } }, 403)) as unknown as typeof fetch;
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl });

    const error = await captureError(client.request({ organizationId: ORG_A, method: "GET", path: "/v1/pqrs" }));
    expect(error).toMatchObject({ code: "http_403" });
    expectNoToken(error);
  });

  test("invalid JSON success body that echoes the token is not included", async () => {
    const fetchImpl = (async () => new Response(`garbage Authorization: Bearer ${TOKEN}`, { status: 200 })) as unknown as typeof fetch;
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl });

    const error = await captureError(client.request({ organizationId: ORG_A, method: "GET", path: "/v1/pqrs" }));
    expect(error).toMatchObject({ code: "invalid_json" });
    expectNoToken(error);
  });

  test("redirect error path carries no token", async () => {
    const fetchImpl = (async () =>
      new Response(null, { status: 302, headers: { location: `https://evil.test/?t=${TOKEN}` } })) as unknown as typeof fetch;
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl });

    const error = await captureError(client.request({ organizationId: ORG_A, method: "GET", path: "/v1/pqrs" }));
    expect(error).toMatchObject({ code: "redirect_not_allowed" });
    expectNoToken(error);
  });

  test("a 5xx response body is cancelled before the retry", async () => {
    let cancelled = false;
    const fetchImpl = (async () => {
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode(`Bearer ${TOKEN}`));
          controller.close();
        },
        cancel() {
          cancelled = true;
        },
      });
      return new Response(body, { status: 503 });
    }) as unknown as typeof fetch;
    const client = createGestiaPHApiClient({ baseUrl: BASE, token: TOKEN, fetch: fetchImpl, retryDelayMs: 0, maxIdempotentAttempts: 2 });

    const error = await captureError(client.request({ organizationId: ORG_A, method: "GET", path: "/v1/pqrs" }));
    expect(error).toMatchObject({ status: 503 });
    expect(cancelled).toBe(true);
    expectNoToken(error);
  });
});
