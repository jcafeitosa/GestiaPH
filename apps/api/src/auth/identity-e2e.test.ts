// Identity flow over real HTTP on the gestiaph_auth pool: sign-up, verification from the outbox, sign-in,
// get-session, sign-out (session row removed), rate limit, and 42501 denials outside the auth grants.
// Skipped (not thrown) when TEST_AUTH_DATABASE_URL or TEST_API_DATABASE_URL is missing; scripts/test-db.sh and CI set both.
import { afterAll, describe, expect, test } from "bun:test";
import { SQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { authDb, db } from "../db/client.ts";
import { sqlStateOf } from "../db/pg-errors.ts";
import { user } from "../db/schema.ts";
import { env } from "../env.ts";
import { waitForCondition } from "../../test/wait-for.ts";
import { createAuth } from "./auth.ts";
import { createOutboxSender } from "./email-sender.ts";

/** Deadline for the verification e-mail to reach the outbox: the send is fire-and-forget (RF-072). */
const OUTBOX_DEADLINE_MS = 5_000;

/** First row from a drizzle execute() result, whichever driver shape it returns. */
async function firstRow<T>(query: Promise<unknown>): Promise<T> {
  const result = (await query) as T[] | { rows: T[] };
  const rows = Array.isArray(result) ? result : result.rows;
  return rows[0] as T;
}

const TEST_API_DATABASE_URL = process.env.TEST_API_DATABASE_URL ?? "";
const enabled = [TEST_API_DATABASE_URL, process.env.TEST_AUTH_DATABASE_URL].every(Boolean);

describe.skipIf(!enabled)("identity end-to-end over HTTP (gestiaph_auth pool)", () => {
  const outboxFile = join(tmpdir(), `gestiaph-identity-e2e-${crypto.randomUUID()}.jsonl`);
  const auth = createAuth({ emailSender: createOutboxSender(outboxFile), rateLimitEnabled: true });
  const origin = new URL(env.BETTER_AUTH_URL).origin;
  const password = "Clave-segura-2026!";
  const email = `e2e-${crypto.randomUUID()}@test.local`;

  afterAll(async () => {
    await db.delete(user).where(eq(user.email, email));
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

  function get(path: string, cookie: string) {
    return auth.handler(
      new Request(`${env.BETTER_AUTH_URL}/api/auth${path}?disableCookieCache=true`, {
        headers: { origin, cookie },
      }),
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

  async function userId(): Promise<string> {
    const row = await firstRow<{ id: string }>(authDb.execute(sql`select "id" from "user" where "email" = ${email}`));
    return row.id;
  }

  async function sessionCount(id: string): Promise<number> {
    const row = await firstRow<{ n: number }>(
      authDb.execute(sql`select count(*)::int as n from "session" where "user_id" = ${id}`),
    );
    return row.n;
  }

  /**
   * Raw outbox text once a line for this e-mail carries a verification token. The send is not awaited by
   * Better Auth (RF-072), so the line may land after the sign-up response: wait by condition with a named
   * deadline. A missing file (ENOENT) means nothing has been written yet, not an error.
   */
  function verificationOutbox(): Promise<string> {
    return waitForCondition(
      async () => {
        const raw = await readFile(outboxFile, "utf8").catch((err: unknown) => {
          if ((err as NodeJS.ErrnoException).code === "ENOENT") return "";
          throw err;
        });
        return raw.split("\n").some((line) => line.includes(email) && line.includes("token=")) ? raw : null;
      },
      { timeoutMs: OUTBOX_DEADLINE_MS, label: `verification e-mail for ${email} in outbox` },
    );
  }

  test("sign-up over HTTP creates an unverified account and sends a verification link through the outbox", async () => {
    const res = await post("/sign-up/email", { email, password, name: "E2E" });
    expect(res.status).toBe(200);
    expect(res.headers.getSetCookie()).toEqual([]);
    const outbox = await verificationOutbox();
    expect(outbox.split("\n").some((line) => line.includes(email) && line.includes("token="))).toBe(true);
  });

  test("verification link from the outbox marks the account verified", async () => {
    const line = (await verificationOutbox()).split("\n").filter((l) => l.includes(email)).at(-1) ?? "";
    const token = /token=([A-Za-z0-9._~-]+)/.exec(line)?.[1];
    expect(token).toBeTruthy();
    const res = await auth.handler(
      new Request(`${env.BETTER_AUTH_URL}/api/auth/verify-email?token=${token}`, { headers: { origin } }),
    );
    expect(res.status).toBeLessThan(400);
    const row = await firstRow<{ email_verified: boolean }>(
      authDb.execute(sql`select "email_verified" from "user" where "email" = ${email}`),
    );
    expect(row.email_verified).toBe(true);
  });

  test("sign-in issues one session; get-session returns it; sign-out removes the row (1 -> 0)", async () => {
    const id = await userId();
    const signIn = await post("/sign-in/email", { email, password });
    expect(signIn.status).toBe(200);
    const cookie = cookieHeader(signIn);
    expect(cookie).not.toBe("");
    expect(await sessionCount(id)).toBe(1);

    const session = await get("/get-session", cookie);
    expect(session.status).toBe(200);
    expect(((await session.json()) as { user: { email: string } }).user.email).toBe(email);

    const signOut = await post("/sign-out", {}, { cookie });
    expect(signOut.status).toBe(200);
    expect(await sessionCount(id)).toBe(0);

    const after = await get("/get-session", cookie);
    expect(await after.json()).toBeNull();
  });

  test("repeated bad sign-ins hit the rate limit with 429", async () => {
    const headers = { "x-real-ip": "10.77.7.7" };
    let limited = false;
    for (let i = 0; i < 40 && !limited; i++) {
      const res = await post("/sign-in/email", { email, password: "incorrecta-000" }, headers);
      limited = res.status === 429;
    }
    expect(limited).toBe(true);
  });

  test("gestiaph_auth is denied tenant tables and auth tables without a grant (SQLSTATE 42501)", async () => {
    const denied = [
      sql`select 1 from "coproperties" limit 1`,
      sql`select 1 from "unit" limit 1`,
      sql`select 1 from "memberships" limit 1`,
      sql`delete from "user"`,
    ];
    for (const query of denied) {
      let state: string | undefined;
      try {
        await authDb.execute(query);
      } catch (err) {
        state = sqlStateOf(err);
      }
      expect(state).toBe("42501");
    }
  });

  test("gestiaph_auth cannot re-parent a session or account row (UPDATE of user_id, SQLSTATE 42501)", async () => {
    const denied = [
      sql`update "session" set "user_id" = 'otro-usuario'`,
      sql`update "account" set "user_id" = 'otro-usuario'`,
    ];
    for (const query of denied) {
      let state: string | undefined;
      try {
        await authDb.execute(query);
      } catch (err) {
        state = sqlStateOf(err);
      }
      expect(state).toBe("42501");
    }
  });

  describe("gestiaph_api and gestiaph_app have no grant on auth tables", () => {
    const authTables = ["user", "session", "account", "verification", "two_factor", "rate_limit"];

    test.each(authTables)("%s: gestiaph_api and gestiaph_app (SET LOCAL ROLE) get 42501", async (table) => {
      const apiUrl = TEST_API_DATABASE_URL;
      const api = new SQL({ url: apiUrl, max: 1 });
      try {
        const direct = await api.unsafe(`select 1 from "${table}" limit 1`).then(
          () => undefined,
          (err: unknown) => sqlStateOf(err),
        );
        expect(direct).toBe("42501");

        const viaAppRole = await api
          .begin(async (tx) => {
            await tx.unsafe("SET LOCAL ROLE gestiaph_app");
            await tx.unsafe(`select 1 from "${table}" limit 1`);
          })
          .then(
            () => undefined,
            (err: unknown) => sqlStateOf(err),
          );
        expect(viaAppRole).toBe("42501");
      } finally {
        await api.close();
      }
    });
  });
});
