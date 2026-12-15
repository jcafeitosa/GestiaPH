// Canary tests for POST /v1/porteria/visits (CISO review P1). Synthetic data only. The canary tokens stand for a raw
// scan, RH and fingerprint minutiae; none may reach the response, a log line, the idempotency key or the database.
// Answers are produced before any write, so the negative cases need no TEST_DATABASE_URL. The row-count check runs
// only when a database is configured.
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, spyOn, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_DELTA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { walkInIdempotencyKey, WALK_IN_ALLOWED_FIELDS } from "./visitor-policy.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const CANARY_TOKENS = ["ZZ+CANARY", "CANARY-MINUTIAE-7F3A-9C1E", "CANARY-BIRTH", "CANARY-PHOTO"];

// A fake cédula barcode with canary bytes where RH and minutiae would be. Not a real document.
const CANARY_RAW =
  "00" + "12345678" + "\u0000".repeat(30) + "87654321" + "0099999999" + "PRUEBA" + "\u0000".repeat(16) +
  "ZZ+CANARY" + "\u0001CANARY-MINUTIAE-7F3A-9C1E\u0002";

const CANARY_EXTRAS: Record<string, string> = {
  raw: CANARY_RAW,
  rh: "ZZ+CANARY",
  minutiae: "CANARY-MINUTIAE-7F3A-9C1E",
  birth_date: "CANARY-BIRTH",
  photo: "CANARY-PHOTO",
};

const app = createApp();
const UUID = "3f2b8c1e-9d4a-4b7e-8a61-2c5d0e9f7a13";

function post(user: string, body: unknown): Request {
  return new Request("http://localhost/v1/porteria/visits", {
    method: "POST",
    headers: {
      "x-coproperty-id": DEV_COPROPERTY_A,
      "x-dev-user-id": user,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

function expectNoCanary(text: string) {
  for (const token of CANARY_TOKENS) expect(text).not.toContain(token);
}

async function visitorLogCount(): Promise<number> {
  const rows = await db.execute<{ n: number }>(sql`select count(*)::int as n from visitor_log`);
  return rows[0]?.n ?? 0;
}

beforeEach(() => {
  resetDevTenantStore();
});

describe("canary (b): extra body fields with raw, RH, minutiae, birth date or photo", () => {
  test("answers 400 invalid_field, echoes no canary value and names no key", async () => {
    const res = await app.handle(
      post(DEV_USER_DELTA, { visitor_name: "Ana", document_number: "1020304050", ...CANARY_EXTRAS }),
    );
    expect(res.status).toBe(400);
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({
      error: "invalid_field",
      message: "La solicitud contiene campos no permitidos.",
    });
    expectNoCanary(text);
    for (const key of Object.keys(CANARY_EXTRAS)) expect(text).not.toContain(key);
  });

  test("each forbidden key on its own is refused with invalid_field", async () => {
    for (const [key, value] of Object.entries(CANARY_EXTRAS)) {
      const res = await app.handle(
        post(DEV_USER_DELTA, { visitor_name: "Ana", document_number: "1020304050", [key]: value }),
      );
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ error: "invalid_field" });
    }
  });

  test("a body that is an array or carries an unknown key is refused, and no visitor row is written", async () => {
    const before = DB_TESTS ? await visitorLogCount() : 0;
    const arrayRes = await app.handle(post(DEV_USER_DELTA, [CANARY_RAW]));
    expect(arrayRes.status).toBe(400);
    const res = await app.handle(post(DEV_USER_DELTA, { visitor_name: "Ana", document_number: "1020304050", raw: CANARY_RAW }));
    expect(res.status).toBe(400);
    if (DB_TESTS) expect(await visitorLogCount()).toBe(before);
  });

  test("a residente sending canary fields gets the same schema answer, not a role message with values", async () => {
    const res = await app.handle(post(DEV_USER_ZETA, { visitor_name: "Ana", document_number: "1020", rh: "ZZ+CANARY" }));
    expect(res.status).toBe(400);
    expectNoCanary(await res.text());
  });
});

describe("canary (c): the route call writes nothing to the console", () => {
  test("a refused canary body leaves no console output containing canary bytes", async () => {
    const methods = ["log", "info", "warn", "error", "debug", "trace"] as const;
    const captured: unknown[][] = [];
    const spies = methods.map((method) =>
      spyOn(console, method).mockImplementation((...args: unknown[]) => {
        captured.push(args);
      }),
    );
    try {
      await app.handle(post(DEV_USER_DELTA, { visitor_name: "Ana", document_number: "1020304050", ...CANARY_EXTRAS }));
      await app.handle(
        new Request("http://localhost/v1/porteria/visits", {
          method: "POST",
          headers: { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": DEV_USER_DELTA, "content-type": "application/json" },
          body: '{"raw": "ZZ+CANARY CANARY-MINUTIAE-7F3A-9C1E',
        }),
      );
      await app.handle(post(DEV_USER_DELTA, { visitor_name: "Ana", document_number: "ZZ+CANARY" }));
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
    expectNoCanary(JSON.stringify(captured));
  });
});

describe("canary (a) on the server side: the idempotency key and the schema", () => {
  test("the walk-in idempotency key derived from a client_event_id holds no canary bytes", () => {
    const key = walkInIdempotencyKey({ copropertyId: DEV_COPROPERTY_A, clientEventId: UUID });
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expectNoCanary(key);
  });

  test("the allow-list is exactly the agreed walk-in shape", () => {
    expect([...WALK_IN_ALLOWED_FIELDS].sort()).toEqual(
      ["client_event_id", "destination", "document_number", "document_type", "kind", "unit_id", "visitor_name"].sort(),
    );
  });

  test("the route module never calls the scan parser on a request field", () => {
    const source = readFileSync(new URL("./handlers.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/parseIdDocument|parseMrzOcrText|parsePdf417Cedula|parseTd1/);
  });
});
