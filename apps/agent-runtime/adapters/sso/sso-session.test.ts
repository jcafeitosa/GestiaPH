import { describe, expect, test } from "bun:test";
import { Buffer } from "node:buffer";
import {
  readSsoConfig,
  resolveSsoSession,
  SSO_DEFAULT_TIMEOUT_MS,
  type SsoAuditRecord,
  type SsoConfig,
  type SsoFetch,
} from "./sso-session.ts";

const BASE = "https://api.gestiaph.test";
const CO = "11111111-2222-4333-8444-555555555555";
const CO_OTHER = "99999999-2222-4333-8444-555555555555";
const MC = "aaaaaaaa-2222-4333-8444-555555555555";
const USER = "user-1";
const NOW_MS = Date.UTC(2026, 11, 11, 12, 0, 0);
const NOW_S = Math.floor(NOW_MS / 1000);
const config: SsoConfig = { baseUrl: BASE, timeoutMs: 1000 };

type Membership = {
  coproperty_id: string;
  management_company_id: string;
  roles: string[];
  status: string;
};

const membership = (overrides: Partial<Membership> = {}): Membership => ({
  coproperty_id: CO,
  management_company_id: MC,
  roles: ["admin_ph"],
  status: "active",
  ...overrides,
});

const sessionOk = { user: { id: USER }, session: { id: "s1" } };
const membershipsOk = { memberships: [membership()] };

type Call = { url: string; headers: Record<string, string> };

/** Fake fetch: answers get-session and memberships, recording every call. */
function fakeFetch(
  options: { session?: Response | (() => Response); memberships?: Response | (() => Response) } = {},
): { fetch: SsoFetch; calls: Call[] } {
  const calls: Call[] = [];
  const fetch: SsoFetch = async (url, init) => {
    calls.push({ url, headers: { ...(init.headers as Record<string, string>) } });
    const isSession = url.endsWith("/api/auth/get-session");
    const answer = isSession ? options.session : options.memberships;
    if (answer === undefined) return Response.json(isSession ? sessionOk : membershipsOk);
    return typeof answer === "function" ? answer() : answer.clone();
  };
  return { fetch, calls };
}

function membershipsWith(entries: Partial<Membership>[]): () => Response {
  return () => Response.json({ memberships: entries.map((e) => membership(e)) });
}

function b64url(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

/** Builds an unsigned test token. The adapter checks claims only; apps/api checks the signature. */
function token(claims: Record<string, unknown>): string {
  const base: Record<string, unknown> = { aud: "agent-runtime", iat: NOW_S - 60, exp: NOW_S + 600, ...claims };
  for (const key of Object.keys(base)) if (base[key] === undefined) delete base[key];
  return `${b64url({ alg: "none", typ: "JWT" })}.${b64url(base)}.sig`;
}

function req(init: Record<string, string> = {}): Headers {
  return new Headers({ "x-coproperty-id": CO, cookie: "gestiaph.session_token=abc", ...init });
}

function firstCall(calls: readonly Call[]): Call {
  const call = calls[0];
  if (!call) throw new Error("expected at least one request");
  return call;
}

const resolve = (headers: Headers, extra: Parameters<typeof resolveSsoSession>[1] = {}) =>
  resolveSsoSession(headers, { config, now: () => NOW_MS, ...extra });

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

describe("resolveSsoSession: transport and session (fail closed)", () => {
  test("valid cookie session in a copropiedad returns the identity and an audit record", async () => {
    const { fetch } = fakeFetch();
    const result = await resolve(req(), { fetch });
    expect(result).toEqual({
      userId: USER,
      context: { kind: "copropiedad", id: CO },
      role: "admin_ph",
      audit: expect.objectContaining({ userId: USER, role: "admin_ph", roleSelection: "defaulted", credential: "cookie" }),
    });
  });

  test("cookie is forwarded as Cookie, never as Authorization", async () => {
    const { fetch, calls } = fakeFetch();
    await resolve(req(), { fetch });
    expect(calls.map((c) => c.url)).toEqual([`${BASE}/api/auth/get-session`, `${BASE}/v1/session/memberships`]);
    expect(firstCall(calls).headers.cookie).toBe("gestiaph.session_token=abc");
    expect(firstCall(calls).headers.authorization).toBeUndefined();
  });

  test("401 from the session endpoint returns null", async () => {
    const { fetch } = fakeFetch({ session: new Response("unauthorized", { status: 401 }) });
    await expect(resolve(req(), { fetch })).resolves.toBeNull();
  });

  test("500 from the session endpoint returns null", async () => {
    const { fetch } = fakeFetch({ session: new Response("boom", { status: 500 }) });
    await expect(resolve(req(), { fetch })).resolves.toBeNull();
  });

  test("500 from the memberships endpoint returns null", async () => {
    const { fetch } = fakeFetch({ memberships: new Response("boom", { status: 500 }) });
    await expect(resolve(req(), { fetch })).resolves.toBeNull();
  });

  test("null body (no session) returns null", async () => {
    const { fetch } = fakeFetch({ session: () => Response.json(null) });
    await expect(resolve(req(), { fetch })).resolves.toBeNull();
  });

  test("network error returns null", async () => {
    const fetch: SsoFetch = async () => {
      throw new TypeError("fetch failed");
    };
    await expect(resolve(req(), { fetch })).resolves.toBeNull();
  });

  test("timeout returns null", async () => {
    const fetch: SsoFetch = (_url, init) =>
      new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(new DOMException("timed out", "TimeoutError")));
      });
    const started = Date.now();
    await expect(resolve(req(), { config: { baseUrl: BASE, timeoutMs: 20 }, fetch })).resolves.toBeNull();
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("malformed JSON returns null", async () => {
    const { fetch } = fakeFetch({ session: new Response("{not json", { status: 200 }) });
    await expect(resolve(req(), { fetch })).resolves.toBeNull();
  });

  test("session body without user id returns null", async () => {
    const bodies = [{}, { user: {}, session: {} }, { user: { id: "" }, session: {} }, { user: { id: 7 }, session: {} }, { user: { id: USER } }];
    for (const body of bodies) {
      const { fetch } = fakeFetch({ session: () => Response.json(body) });
      await expect(resolve(req(), { fetch })).resolves.toBeNull();
    }
  });

  test("malformed memberships body or entry returns null", async () => {
    const bodies: unknown[] = [
      {},
      { memberships: "x" },
      { memberships: [null] },
      null,
      { memberships: [{ coproperty_id: CO, management_company_id: MC, roles: ["admin_ph"] }] },
      { memberships: [{ coproperty_id: CO, management_company_id: MC, roles: "admin_ph", status: "active" }] },
      { memberships: [{ coproperty_id: CO, management_company_id: MC, roles: [""], status: "active" }] },
      { memberships: [{ coproperty_id: CO, roles: ["admin_ph"], status: "active" }] },
      // One malformed entry denies even when another entry is valid.
      { memberships: [membership(), { coproperty_id: CO_OTHER, roles: ["admin_ph"] }] },
    ];
    for (const body of bodies) {
      const { fetch } = fakeFetch({ memberships: () => Response.json(body) });
      await expect(resolve(req(), { fetch })).resolves.toBeNull();
    }
  });

  test("no credential makes no request and returns null", async () => {
    const { fetch, calls } = fakeFetch();
    await expect(resolve(new Headers({ "x-coproperty-id": CO }), { fetch })).resolves.toBeNull();
    await expect(resolve(req({ cookie: "  " }), { fetch })).resolves.toBeNull();
    expect(calls).toHaveLength(0);
  });

  test("missing base URL disables the adapter", async () => {
    const { fetch, calls } = fakeFetch();
    await expect(resolve(req(), { config: { baseUrl: null, timeoutMs: 1000 }, fetch })).resolves.toBeNull();
    expect(calls).toHaveLength(0);
  });

  test("a failed response never grants access, whatever the other fields say", async () => {
    const failures: SsoFetch[] = [
      async () => new Response("", { status: 403 }),
      async () => {
        throw new Error("down");
      },
      async () => Response.json({ user: { id: USER }, session: {}, memberships: [] }),
    ];
    for (const fetch of failures) {
      await expect(resolve(req(), { fetch })).resolves.toBeNull();
    }
  });
});

describe("resolveSsoSession: bearer audience and lifetime (point 1)", () => {
  test("valid runtime bearer resolves; only Authorization is forwarded", async () => {
    const { fetch, calls } = fakeFetch();
    const headers = new Headers({ "x-coproperty-id": CO, authorization: `Bearer ${token({})}` });
    const result = await resolve(headers, { fetch });
    expect(result?.audit.credential).toBe("bearer");
    expect(firstCall(calls).headers.authorization).toBe(`Bearer ${token({})}`);
    expect(firstCall(calls).headers.cookie).toBeUndefined();
  });

  test("audience array that contains agent-runtime is accepted", async () => {
    const { fetch } = fakeFetch();
    const headers = new Headers({ "x-coproperty-id": CO, authorization: `Bearer ${token({ aud: ["other", "agent-runtime"] })}` });
    await expect(resolve(headers, { fetch })).resolves.not.toBeNull();
  });

  test("missing audience is denied", async () => {
    const { fetch, calls } = fakeFetch();
    const claims = { aud: undefined, iat: NOW_S - 60, exp: NOW_S + 600 };
    const headers = new Headers({ "x-coproperty-id": CO, authorization: `Bearer ${token(claims)}` });
    await expect(resolve(headers, { fetch })).resolves.toBeNull();
    expect(calls).toHaveLength(0);
  });

  test("different audience is denied", async () => {
    const { fetch } = fakeFetch();
    for (const aud of ["web", ["web"], [], 42]) {
      const headers = new Headers({ "x-coproperty-id": CO, authorization: `Bearer ${token({ aud })}` });
      await expect(resolve(headers, { fetch })).resolves.toBeNull();
    }
  });

  test("bearer that fails the audience check is denied even with a valid cookie", async () => {
    const { fetch, calls } = fakeFetch();
    const headers = req({ authorization: `Bearer ${token({ aud: "web" })}` });
    await expect(resolve(headers, { fetch })).resolves.toBeNull();
    expect(calls).toHaveLength(0);
  });

  test("expired token is denied", async () => {
    const { fetch } = fakeFetch();
    const headers = new Headers({ "x-coproperty-id": CO, authorization: `Bearer ${token({ exp: NOW_S - 1, iat: NOW_S - 901 })}` });
    await expect(resolve(headers, { fetch })).resolves.toBeNull();
  });

  test("lifetime above 15 minutes is denied, exactly 15 minutes is accepted", async () => {
    const { fetch } = fakeFetch();
    const tooLong = new Headers({ "x-coproperty-id": CO, authorization: `Bearer ${token({ iat: NOW_S - 60, exp: NOW_S + 901 })}` });
    await expect(resolve(tooLong, { fetch })).resolves.toBeNull();
    const exact = new Headers({ "x-coproperty-id": CO, authorization: `Bearer ${token({ iat: NOW_S, exp: NOW_S + 900 })}` });
    await expect(resolve(exact, { fetch })).resolves.not.toBeNull();
  });

  test("missing or non-numeric iat/exp is denied", async () => {
    const { fetch } = fakeFetch();
    for (const claims of [{ iat: undefined, exp: NOW_S + 600 }, { iat: NOW_S, exp: undefined }, { iat: NOW_S, exp: "soon" }]) {
      const headers = new Headers({ "x-coproperty-id": CO, authorization: `Bearer ${token(claims)}` });
      await expect(resolve(headers, { fetch })).resolves.toBeNull();
    }
  });

  test("token not yet valid (nbf in the future) is denied", async () => {
    const { fetch } = fakeFetch();
    const headers = new Headers({ "x-coproperty-id": CO, authorization: `Bearer ${token({ nbf: NOW_S + 60 })}` });
    await expect(resolve(headers, { fetch })).resolves.toBeNull();
  });

  test("opaque or malformed bearer is denied", async () => {
    const { fetch } = fakeFetch();
    for (const value of ["opaque-token", "a.b", "a.!!!.c", `${b64url("not-an-object")}.x.y`]) {
      const headers = new Headers({ "x-coproperty-id": CO, authorization: `Bearer ${value}` });
      await expect(resolve(headers, { fetch })).resolves.toBeNull();
    }
  });

  test("non-Bearer authorization scheme is denied", async () => {
    const { fetch } = fakeFetch();
    const headers = new Headers({ "x-coproperty-id": CO, authorization: "Basic dXNlcjpwdw==" });
    await expect(resolve(headers, { fetch })).resolves.toBeNull();
  });

});

describe("resolveSsoSession: organization context (point 2)", () => {
  test("copropiedad header matching an active membership resolves", async () => {
    const { fetch } = fakeFetch();
    const result = await resolve(req({ "x-coproperty-id": CO.toUpperCase() }), { fetch });
    expect(result?.context).toEqual({ kind: "copropiedad", id: CO });
  });

  test("copropiedad header with no matching membership is denied", async () => {
    const { fetch } = fakeFetch();
    await expect(resolve(req({ "x-coproperty-id": CO_OTHER }), { fetch })).resolves.toBeNull();
  });

  test("copropiedad header matching an inactive membership is denied", async () => {
    const { fetch } = fakeFetch({ memberships: membershipsWith([{ status: "suspended" }]) });
    await expect(resolve(req(), { fetch })).resolves.toBeNull();
  });

  test("copropiedad with duplicate active memberships is denied", async () => {
    const { fetch } = fakeFetch({ memberships: membershipsWith([{}, { roles: ["residente"] }]) });
    await expect(resolve(req(), { fetch })).resolves.toBeNull();
  });

  test("administradora header matches active memberships by management_company_id", async () => {
    const { fetch } = fakeFetch({
      memberships: membershipsWith([
        { coproperty_id: CO, roles: ["admin_ph"] },
        { coproperty_id: CO_OTHER, roles: ["accountant"] },
      ]),
    });
    const headers = new Headers({ "x-management-company-id": MC, cookie: "s=1" });
    const result = await resolve(headers, { fetch });
    expect(result?.context).toEqual({ kind: "administradora", id: MC });
    expect(result?.audit.candidateRoles).toEqual(["admin_ph", "accountant"]);
  });

  test("administradora header matching only inactive memberships is denied", async () => {
    const { fetch } = fakeFetch({ memberships: membershipsWith([{ status: "terminated" }]) });
    await expect(resolve(new Headers({ "x-management-company-id": MC, cookie: "s=1" }), { fetch })).resolves.toBeNull();
  });

  test("administradora header that matches no management company is denied", async () => {
    const { fetch } = fakeFetch();
    const headers = new Headers({ "x-management-company-id": CO_OTHER, cookie: "s=1" });
    await expect(resolve(headers, { fetch })).resolves.toBeNull();
  });

  test("both context headers, or neither, are denied before any request", async () => {
    const { fetch, calls } = fakeFetch();
    await expect(resolve(req({ "x-management-company-id": MC }), { fetch })).resolves.toBeNull();
    await expect(resolve(new Headers({ cookie: "s=1" }), { fetch })).resolves.toBeNull();
    expect(calls).toHaveLength(0);
  });

  test("malformed context id is denied before any request", async () => {
    const { fetch, calls } = fakeFetch();
    await expect(resolve(req({ "x-coproperty-id": "not-a-uuid" }), { fetch })).resolves.toBeNull();
    expect(calls).toHaveLength(0);
  });
});

describe("resolveSsoSession: role selection and audit (point 3)", () => {
  const multi = membershipsWith([{ roles: ["admin_ph", "residente"] }]);

  test("client-chosen role held by the user is used and recorded as chosen", async () => {
    const { fetch } = fakeFetch({ memberships: multi });
    const result = await resolve(req({ "x-active-role": "admin_ph" }), { fetch });
    expect(result?.role).toBe("admin_ph");
    expect(result?.audit).toMatchObject({ role: "admin_ph", roleSelection: "chosen", candidateRoles: ["admin_ph", "residente"] });
  });

  test("client-chosen role the user does not hold is denied", async () => {
    const { fetch } = fakeFetch({ memberships: multi });
    await expect(resolve(req({ "x-active-role": "director" }), { fetch })).resolves.toBeNull();
  });

  test("invalid or unknown X-Active-Role value is denied", async () => {
    const { fetch } = fakeFetch({ memberships: multi });
    for (const value of ["Admin PH", "admin-ph", "root", ""]) {
      await expect(resolve(req({ "x-active-role": value }), { fetch })).resolves.toBeNull();
    }
  });

  test("without a choice, the lowest-privilege role is defaulted and recorded", async () => {
    const { fetch } = fakeFetch({ memberships: multi });
    const result = await resolve(req(), { fetch });
    expect(result?.role).toBe("residente");
    expect(result?.audit).toMatchObject({ role: "residente", roleSelection: "defaulted" });
  });

  test("a single role is defaulted to itself", async () => {
    const { fetch } = fakeFetch();
    const result = await resolve(req(), { fetch });
    expect(result?.audit).toMatchObject({ role: "admin_ph", roleSelection: "defaulted" });
  });

  test("unknown role in the memberships denies the resolution, even when another role is chosen", async () => {
    const { fetch } = fakeFetch({ memberships: membershipsWith([{ roles: ["admin_ph", "unknown_role"] }]) });
    await expect(resolve(req({ "x-active-role": "admin_ph" }), { fetch })).resolves.toBeNull();
    await expect(resolve(req(), { fetch })).resolves.toBeNull();
  });

  test("a membership with no roles is denied", async () => {
    const { fetch } = fakeFetch({ memberships: membershipsWith([{ roles: [] }]) });
    await expect(resolve(req(), { fetch })).resolves.toBeNull();
  });
});

describe("resolveSsoSession: audit record (point 3)", () => {
  test("each granted resolution calls the injected audit function with the choice", async () => {
    const { fetch } = fakeFetch({ memberships: membershipsWith([{ roles: ["admin_ph", "residente"] }]) });
    const records: SsoAuditRecord[] = [];
    await resolve(req({ "x-active-role": "admin_ph" }), { fetch, audit: (r) => void records.push(r) });
    await resolve(req(), { fetch, audit: (r) => void records.push(r) });
    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({
      userId: USER,
      context: { kind: "copropiedad", id: CO },
      credential: "cookie",
      role: "admin_ph",
      roleSelection: "chosen",
      resolvedAt: new Date(NOW_MS).toISOString(),
    });
    expect(records[1]).toMatchObject({ role: "residente", roleSelection: "defaulted" });
  });

  test("denied resolutions do not call the audit function", async () => {
    const { fetch } = fakeFetch({ session: new Response("", { status: 401 }) });
    const records: SsoAuditRecord[] = [];
    await expect(resolve(req(), { fetch, audit: (r) => void records.push(r) })).resolves.toBeNull();
    expect(records).toHaveLength(0);
  });

  test("audit record never contains the credential value", async () => {
    const secret = token({});
    const { fetch } = fakeFetch();
    const result = await resolve(new Headers({ "x-coproperty-id": CO, authorization: `Bearer ${secret}` }), { fetch });
    expect(JSON.stringify(result?.audit)).not.toContain(secret);
  });

  test("an audit function that throws denies the resolution", async () => {
    const { fetch } = fakeFetch();
    await expect(
      resolve(req(), {
        fetch,
        audit: () => {
          throw new Error("sink down");
        },
      }),
    ).resolves.toBeNull();
  });

  test("an audit function that rejects denies the resolution", async () => {
    const { fetch } = fakeFetch();
    await expect(resolve(req(), { fetch, audit: async () => Promise.reject(new Error("sink down")) })).resolves.toBeNull();
  });

  test("result always carries an audit record, even without an audit sink", async () => {
    const { fetch } = fakeFetch();
    const result = await resolve(req(), { fetch });
    expect(result?.audit.roleSelection).toBe("defaulted");
  });
});
