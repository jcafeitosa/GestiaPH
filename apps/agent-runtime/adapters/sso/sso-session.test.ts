import { describe, expect, test } from "bun:test";
import {
  readSsoConfig,
  resolveSsoSession,
  SSO_DEFAULT_TIMEOUT_MS,
  type SsoConfig,
  type SsoFetch,
} from "./sso-session.ts";

const BASE = "https://api.gestiaph.test";
const CO = "11111111-2222-4333-8444-555555555555";
const USER = "user-1";
const config: SsoConfig = { baseUrl: BASE, timeoutMs: 1000 };

type Call = { url: string; headers: Record<string, string> };

const sessionOk = { user: { id: USER }, session: { id: "s1" } };
const membershipsOk = {
  memberships: [{ management_company_id: "mc-1", coproperty_id: CO, roles: ["admin_ph"] }],
};

/** Fake fetch: answers get-session and memberships from the given bodies, recording every call. */
function fakeFetch(
  options: {
    session?: Response | (() => Response);
    memberships?: Response | (() => Response);
  } = {},
): { fetch: SsoFetch; calls: Call[] } {
  const calls: Call[] = [];
  const fetch: SsoFetch = async (url, init) => {
    calls.push({ url, headers: { ...(init.headers as Record<string, string>) } });
    const answer = url.endsWith("/api/auth/get-session") ? options.session : options.memberships;
    if (answer === undefined) return Response.json(url.endsWith("get-session") ? sessionOk : membershipsOk);
    return typeof answer === "function" ? answer() : answer.clone();
  };
  return { fetch, calls };
}

const cookieCred = { cookie: "gestiaph.session_token=abc" };

function firstCall(calls: readonly Call[]): Call {
  const call = calls[0];
  if (!call) throw new Error("expected at least one request");
  return call;
}

describe("readSsoConfig", () => {
  test("reads the URL and timeout from env", () => {
    expect(
      readSsoConfig({ GESTIAPH_API_URL: "https://api.gestiaph.test/", GESTIAPH_SSO_TIMEOUT_MS: "2500" }),
    ).toEqual({ baseUrl: "https://api.gestiaph.test", timeoutMs: 2500 });
  });

  test("denies everything when the URL is missing or unsafe", () => {
    expect(readSsoConfig({}).baseUrl).toBeNull();
    expect(readSsoConfig({ GESTIAPH_API_URL: "not a url" }).baseUrl).toBeNull();
    expect(readSsoConfig({ GESTIAPH_API_URL: "http://api.gestiaph.test" }).baseUrl).toBeNull();
    expect(readSsoConfig({ GESTIAPH_API_URL: "https://user:pw@api.gestiaph.test" }).baseUrl).toBeNull();
    expect(readSsoConfig({ GESTIAPH_API_URL: "https://api.gestiaph.test/?x=1" }).baseUrl).toBeNull();
  });

  test("accepts plain http only for loopback hosts", () => {
    expect(readSsoConfig({ GESTIAPH_API_URL: "http://localhost:3000" }).baseUrl).toBe("http://localhost:3000");
    expect(readSsoConfig({ GESTIAPH_API_URL: "http://127.0.0.1:3000" }).baseUrl).toBe("http://127.0.0.1:3000");
  });

  test("falls back to the default timeout when invalid or out of range", () => {
    for (const raw of ["", "abc", "-5", "0", "1.5", "99999999"]) {
      expect(readSsoConfig({ GESTIAPH_SSO_TIMEOUT_MS: raw }).timeoutMs).toBe(SSO_DEFAULT_TIMEOUT_MS);
    }
  });
});

describe("resolveSsoSession", () => {
  test("valid session with one role returns the identity", async () => {
    const { fetch } = fakeFetch();
    await expect(resolveSsoSession(cookieCred, CO, { config, fetch })).resolves.toEqual({
      userId: USER,
      organizationId: CO,
      role: "admin_ph",
    });
  });

  test("cookie credential is forwarded as Cookie, never as Authorization", async () => {
    const { fetch, calls } = fakeFetch();
    await resolveSsoSession(cookieCred, CO, { config, fetch });
    expect(calls.map((c) => c.url)).toEqual([`${BASE}/api/auth/get-session`, `${BASE}/v1/session/memberships`]);
    const first = firstCall(calls);
    expect(first.headers.cookie).toBe("gestiaph.session_token=abc");
    expect(first.headers.authorization).toBeUndefined();
  });

  test("bearer credential is forwarded as Authorization, never as Cookie", async () => {
    const { fetch, calls } = fakeFetch();
    await expect(resolveSsoSession({ bearer: "tok-123" }, CO, { config, fetch })).resolves.not.toBeNull();
    expect(firstCall(calls).headers.authorization).toBe("Bearer tok-123");
    expect(firstCall(calls).headers.cookie).toBeUndefined();
  });

  test("no credential makes no request and returns null", async () => {
    const { fetch, calls } = fakeFetch();
    await expect(resolveSsoSession({}, CO, { config, fetch })).resolves.toBeNull();
    await expect(resolveSsoSession({ cookie: "  ", bearer: "" }, CO, { config, fetch })).resolves.toBeNull();
    expect(calls).toHaveLength(0);
  });

  test("401 from the session endpoint returns null", async () => {
    const { fetch } = fakeFetch({ session: new Response("unauthorized", { status: 401 }) });
    await expect(resolveSsoSession(cookieCred, CO, { config, fetch })).resolves.toBeNull();
  });

  test("500 from the session endpoint returns null", async () => {
    const { fetch } = fakeFetch({ session: new Response("boom", { status: 500 }) });
    await expect(resolveSsoSession(cookieCred, CO, { config, fetch })).resolves.toBeNull();
  });

  test("500 from the memberships endpoint returns null", async () => {
    const { fetch } = fakeFetch({ memberships: new Response("boom", { status: 500 }) });
    await expect(resolveSsoSession(cookieCred, CO, { config, fetch })).resolves.toBeNull();
  });

  test("null body (no session) returns null", async () => {
    const { fetch } = fakeFetch({ session: () => Response.json(null) });
    await expect(resolveSsoSession(cookieCred, CO, { config, fetch })).resolves.toBeNull();
  });

  test("network error returns null", async () => {
    const fetch: SsoFetch = async () => {
      throw new TypeError("fetch failed");
    };
    await expect(resolveSsoSession(cookieCred, CO, { config, fetch })).resolves.toBeNull();
  });

  test("timeout returns null", async () => {
    const fetch: SsoFetch = (_url, init) =>
      new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(new DOMException("timed out", "TimeoutError")));
      });
    const started = Date.now();
    await expect(
      resolveSsoSession(cookieCred, CO, { config: { baseUrl: BASE, timeoutMs: 20 }, fetch }),
    ).resolves.toBeNull();
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("malformed JSON returns null", async () => {
    const { fetch } = fakeFetch({ session: new Response("{not json", { status: 200 }) });
    await expect(resolveSsoSession(cookieCred, CO, { config, fetch })).resolves.toBeNull();
  });

  test("session body without user id returns null", async () => {
    for (const body of [{}, { user: {}, session: {} }, { user: { id: "" }, session: {} }, { user: { id: 7 }, session: {} }, { user: { id: USER } }]) {
      const { fetch } = fakeFetch({ session: () => Response.json(body) });
      await expect(resolveSsoSession(cookieCred, CO, { config, fetch })).resolves.toBeNull();
    }
  });

  test("malformed memberships body returns null", async () => {
    for (const body of [{}, { memberships: "x" }, { memberships: [null] }, null]) {
      const { fetch } = fakeFetch({ memberships: () => Response.json(body) });
      await expect(resolveSsoSession(cookieCred, CO, { config, fetch })).resolves.toBeNull();
    }
  });

  test("missing organization (no membership for the coproperty) returns null", async () => {
    const other = "99999999-2222-4333-8444-555555555555";
    const { fetch } = fakeFetch({
      memberships: () => Response.json({ memberships: [{ coproperty_id: other, roles: ["admin_ph"] }] }),
    });
    await expect(resolveSsoSession(cookieCred, CO, { config, fetch })).resolves.toBeNull();
  });

  test("empty membership list returns null", async () => {
    const { fetch } = fakeFetch({ memberships: () => Response.json({ memberships: [] }) });
    await expect(resolveSsoSession(cookieCred, CO, { config, fetch })).resolves.toBeNull();
  });

  test("duplicate membership for the coproperty returns null", async () => {
    const { fetch } = fakeFetch({
      memberships: () =>
        Response.json({
          memberships: [
            { coproperty_id: CO, roles: ["admin_ph"] },
            { coproperty_id: CO, roles: ["residente"] },
          ],
        }),
    });
    await expect(resolveSsoSession(cookieCred, CO, { config, fetch })).resolves.toBeNull();
  });

  test("several roles in one coproperty are denied rather than guessed", async () => {
    const { fetch } = fakeFetch({
      memberships: () => Response.json({ memberships: [{ coproperty_id: CO, roles: ["admin_ph", "residente"] }] }),
    });
    await expect(resolveSsoSession(cookieCred, CO, { config, fetch })).resolves.toBeNull();
  });

  test("empty roles or a non-string role returns null", async () => {
    for (const roles of [[], [""], [42]]) {
      const { fetch } = fakeFetch({ memberships: () => Response.json({ memberships: [{ coproperty_id: CO, roles }] }) });
      await expect(resolveSsoSession(cookieCred, CO, { config, fetch })).resolves.toBeNull();
    }
  });

  test("invalid organization id is rejected before any request", async () => {
    const { fetch, calls } = fakeFetch();
    await expect(resolveSsoSession(cookieCred, "not-a-uuid", { config, fetch })).resolves.toBeNull();
    expect(calls).toHaveLength(0);
  });

  test("missing base URL disables the adapter", async () => {
    const { fetch, calls } = fakeFetch();
    await expect(
      resolveSsoSession(cookieCred, CO, { config: { baseUrl: null, timeoutMs: 1000 }, fetch }),
    ).resolves.toBeNull();
    expect(calls).toHaveLength(0);
  });

  test("a null or failed result never grants access, whatever the other fields say", async () => {
    const failures: SsoFetch[] = [
      async () => new Response("", { status: 403 }),
      async () => {
        throw new Error("down");
      },
      async () => Response.json({ user: { id: USER }, session: {}, memberships: [] }),
    ];
    for (const fetch of failures) {
      const result = await resolveSsoSession(cookieCred, CO, { config, fetch });
      expect(result).toBeNull();
    }
  });
});
