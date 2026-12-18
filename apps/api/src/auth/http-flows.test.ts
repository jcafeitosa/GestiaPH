// Better Auth HTTP flows that the other suites only reach through the server API: sign-up over HTTP, cookie
// attributes, sign-out revocation and the origin check on state-changing calls. Gated on TEST_DATABASE_URL.
import { afterAll, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { authDb, db } from "../db/client.ts";
import { user } from "../db/schema.ts";
import { env } from "../env.ts";
import { createAuth } from "./auth.ts";
import { createOutboxSender } from "./email-sender.ts";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { rm } from "node:fs/promises";

describe.skipIf(!process.env.TEST_DATABASE_URL)("Better Auth HTTP flows (Postgres)", () => {
  const outboxFile = join(tmpdir(), `gestiaph-http-flows-${crypto.randomUUID()}.jsonl`);
  const auth = createAuth({ emailSender: createOutboxSender(outboxFile) });
  const origin = new URL(env.BETTER_AUTH_URL).origin;
  const password = "Clave-segura-2026!";
  const emails: string[] = [];

  afterAll(async () => {
    for (const email of emails) await db.delete(user).where(eq(user.email, email));
    await rm(outboxFile, { force: true });
  });

  function post(path: string, body: unknown, headers: Record<string, string> = {}) {
    return auth.handler(
      new Request(`${env.BETTER_AUTH_URL}/api/auth${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", origin, ...headers },
        body: JSON.stringify(body),
      }),
    );
  }

  // disableCookieCache: the API guard reads the session the same way, so a revoked session is seen at once.
  function get(path: string, cookie: string) {
    return auth.handler(
      new Request(`${env.BETTER_AUTH_URL}/api/auth${path}?disableCookieCache=true`, { headers: { origin, cookie } }),
    );
  }

  /** "name=value" pairs from Set-Cookie, dropping cleared cookies. */
  function cookieHeader(res: Response): string {
    return res.headers
      .getSetCookie()
      .map((c) => c.split(";")[0] ?? "")
      .filter((pair) => pair.includes("=") && !pair.endsWith("="))
      .join("; ");
  }

  async function newVerifiedUser(): Promise<string> {
    const email = `http-${crypto.randomUUID()}@test.local`;
    emails.push(email);
    await auth.api.signUpEmail({ body: { email, password, name: "HTTP" } });
    await authDb.update(user).set({ emailVerified: true }).where(eq(user.email, email));
    return email;
  }

  test("sign-up over HTTP creates an unverified account and issues no session", async () => {
    const email = `http-${crypto.randomUUID()}@test.local`;
    emails.push(email);
    const res = await post("/sign-up/email", { email, password, name: "Nuevo" });
    expect(res.status).toBe(200);
    expect(cookieHeader(res)).toBe("");
    const [row] = await authDb.select().from(user).where(eq(user.email, email));
    expect(row?.emailVerified).toBe(false);
  });

  test("sign-in sets an HttpOnly, SameSite=Lax session cookie that resolves to the user", async () => {
    const email = await newVerifiedUser();
    const res = await post("/sign-in/email", { email, password });
    expect(res.status).toBe(200);
    const raw = res.headers.getSetCookie().find((c) => c.includes("session_token"));
    expect(raw).toBeDefined();
    expect(raw).toMatch(/HttpOnly/i);
    expect(raw).toMatch(/SameSite=Lax/i);
    // Session lifetime (RF-172, #444): 24 hours, not the old fixed 7 days (Max-Age=604800).
    expect(raw).toContain("Max-Age=86400");
    const session = (await (await get("/get-session", cookieHeader(res))).json()) as { user?: { email?: string } } | null;
    expect(session?.user?.email).toBe(email);
  });

  test("sign-out revokes the session: the same cookie no longer resolves", async () => {
    const email = await newVerifiedUser();
    const signIn = await post("/sign-in/email", { email, password });
    const cookie = cookieHeader(signIn);
    expect(await (await get("/get-session", cookie)).json()).not.toBeNull();

    const out = await post("/sign-out", {}, { cookie });
    expect(out.status).toBe(200);

    const after = await get("/get-session", cookie);
    expect(await after.json()).toBeNull();
  });

  test("a cookieless sign-in from a foreign origin is refused, even with the right password", async () => {
    const email = await newVerifiedUser();
    const res = await auth.handler(
      new Request(`${env.BETTER_AUTH_URL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://evil.example" },
        body: JSON.stringify({ email, password }),
      }),
    );
    expect(res.status).toBe(403);
    expect(res.headers.getSetCookie().length).toBe(0);
  });

  test("a POST without an Origin header is refused", async () => {
    const res = await auth.handler(
      new Request(`${env.BETTER_AUTH_URL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "x@test.local", password }),
      }),
    );
    expect(res.status).toBe(403);
  });

  test("a state-changing call from a foreign origin that carries a session cookie is refused", async () => {
    const email = await newVerifiedUser();
    const signIn = await post("/sign-in/email", { email, password });
    const cookie = cookieHeader(signIn);
    const res = await auth.handler(
      new Request(`${env.BETTER_AUTH_URL}/api/auth/sign-out`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://evil.example", cookie },
        body: "{}",
      }),
    );
    expect(res.status).toBe(403);
    expect(await (await get("/get-session", cookie)).json()).not.toBeNull();
  });
});
