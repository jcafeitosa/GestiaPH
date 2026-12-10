// HTTP-level tests for the edge pairing routes (M71 P2). Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { createApp } from "../app.ts";
import { db } from "../db/client.ts";
import { user } from "../db/auth-schema.ts";
import { coproperties, managementCompanies } from "../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_ZETA,
} from "../tenant/dev-store.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const A = DEV_COPROPERTY_A;
const B = DEV_COPROPERTY_B;

describe.skipIf(!enabled)("edge pairing routes (HTTP, Postgres)", () => {
  const app = createApp();

  function call(method: "POST" | "GET", path: string, opts: { user?: string; copro?: string; body?: unknown; bearer?: string }) {
    const headers = new Headers();
    if (opts.user) headers.set("x-dev-user-id", opts.user);
    if (opts.copro) headers.set("x-coproperty-id", opts.copro);
    if (opts.bearer) headers.set("authorization", `Bearer ${opts.bearer}`);
    const body = opts.body !== undefined ? JSON.stringify(opts.body) : undefined;
    if (body !== undefined) headers.set("content-type", "application/json");
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method, headers, body })));
  }
  const RUN = crypto.randomUUID().slice(0, 8);

  beforeAll(async () => {
    const now = new Date();
    await db.insert(managementCompanies).values({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." }).onConflictDoNothing();
    await db
      .insert(coproperties)
      .values([
        { id: A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
        { id: B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
      ])
      .onConflictDoNothing();
    for (const id of [DEV_USER_ALPHA, DEV_USER_BETA, DEV_USER_ZETA]) {
      await db
        .insert(user)
        .values({ id, name: "edge-http", email: `${id}@test.local`, emailVerified: false, createdAt: now, updatedAt: now })
        .onConflictDoNothing();
    }
  });

  test("announce, claim by admin of A, then the appliance polls and sees it was claimed", async () => {
    const ann = await call("POST", "/v1/edge/announce", { body: { device_key: crypto.randomUUID() } });
    expect(ann.status).toBe(201);
    const { code, poll_token } = (await ann.json()) as { code: string; poll_token: string };

    const waiting = await call("GET", "/v1/edge/announce/status", { bearer: poll_token });
    expect(((await waiting.json()) as { status: string }).status).toBe("waiting");

    const claim = await call("POST", "/v1/seguridad/video/pairing/claim", {
      user: DEV_USER_ALPHA,
      copro: A,
      body: { code, name: `porteria-${RUN}` },
    });
    expect(claim.status).toBe(201);

    const done = await call("GET", "/v1/edge/announce/status", { bearer: poll_token });
    const status = (await done.json()) as { status: string; coproperty_id: string };
    expect(status).toMatchObject({ status: "claimed", coproperty_id: A });
  });

  test("a resident cannot claim (403) and a used code is refused (404)", async () => {
    const ann = await call("POST", "/v1/edge/announce", { body: { device_key: crypto.randomUUID() } });
    const { code } = (await ann.json()) as { code: string };
    const denied = await call("POST", "/v1/seguridad/video/pairing/claim", {
      user: DEV_USER_ZETA,
      copro: A,
      body: { code, name: `x-${RUN}` },
    });
    expect(denied.status).toBe(403);
    const ok = await call("POST", "/v1/seguridad/video/pairing/claim", {
      user: DEV_USER_ALPHA,
      copro: A,
      body: { code, name: `y-${RUN}` },
    });
    expect(ok.status).toBe(201);
    const again = await call("POST", "/v1/seguridad/video/pairing/claim", {
      user: DEV_USER_BETA,
      copro: B,
      body: { code, name: `z-${RUN}` },
    });
    expect(again.status).toBe(404);
  });
});
