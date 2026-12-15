// M4 OTP canary [DECIDIDO-CEO 2026-12-10, revogavel]: the plain code must never be persisted in clear. After notify (and
// after deliver with that code) it must not appear in event_store, parcel_event, the parcel row, any HTTP response or any
// console output. The only place it may exist is the in-process delivery port, which the test captures. Runs only when
// TEST_DATABASE_URL is set. No manual grants.
import { afterAll, afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { DEV_COPROPERTY_A, DEV_USER_DELTA, resetDevTenantStore } from "../../tenant/dev-store.ts";
import { setParcelOtpDelivery, type ParcelOtpDelivery } from "./parcel-otp-delivery.ts";
import { resetOperationsFixtures } from "./fixture-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const CONSOLE_METHODS = ["log", "info", "warn", "error", "debug"] as const;

const app = createApp();
const codes = new Map<string, string>();
const capture: ParcelOtpDelivery = {
  async send({ parcelId, code }) {
    codes.set(parcelId, code);
  },
};

const unitCode = () => `C${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function call(method: string, path: string, body?: unknown, key?: string): Promise<Response> {
  const headers: Record<string, string> = {
    "x-coproperty-id": DEV_COPROPERTY_A,
    "x-dev-user-id": DEV_USER_DELTA,
    "content-type": "application/json",
  };
  if (key) headers["idempotency-key"] = key;
  return app.handle(new Request(`http://localhost${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }));
}

/** Every text the code could leak into: the parcel's events, custody rows and parcel row, read through the owner connection. */
async function persistedText(parcelId: string): Promise<string[]> {
  return ownerTx(DEV_COPROPERTY_A, async (tx) => {
    const rows = (await tx.execute(sql`
      select payload::text as t from event_store where stream_id = ${`parcel:${parcelId}`}
      union all
      select to_jsonb(pe)::text as t from parcel_event pe where pe.parcel_id = ${parcelId}
      union all
      select to_jsonb(p)::text as t from parcel p where p.id = ${parcelId}
    `)) as { t: string }[];
    return rows.map((r) => r.t);
  });
}

/** Digit run boundaries keep a six-digit code from matching inside a longer number or a timestamp. */
const asCode = (code: string) => new RegExp(`(?<!\\d)${code}(?!\\d)`);

describe.skipIf(!DB_TESTS)("M4 OTP canary: the plain code is never persisted", () => {
  let logged: string[] = [];
  const spies: { mockRestore(): void }[] = [];

  beforeEach(async () => {
    resetDevTenantStore();
    await resetOperationsFixtures();
    codes.clear();
    logged = [];
    setParcelOtpDelivery(capture);
    for (const m of CONSOLE_METHODS) {
      spies.push(spyOn(console, m).mockImplementation((...args: unknown[]) => void logged.push(args.map(String).join(" "))));
    }
  });

  afterEach(() => {
    for (const s of spies.splice(0)) s.mockRestore();
  });

  afterAll(() => setParcelOtpDelivery(undefined));

  test("notify: the code reaches only the delivery port; no row, event, response or log carries it", async () => {
    const reg = await call("POST", "/v1/parcels", { recipient_unit: unitCode() });
    expect(reg.status).toBe(201);
    const id = ((await reg.json()) as { id: string }).id;

    const res = await call("POST", `/v1/parcels/${id}/notify`);
    expect(res.status).toBe(200);
    const responseText = await res.text();

    const code = codes.get(id);
    expect(code).toMatch(/^[0-9]{6}$/);
    expect(responseText).not.toMatch(asCode(code as string));

    for (const text of await persistedText(id)) expect(text).not.toMatch(asCode(code as string));
    expect(logged.join("\n")).not.toMatch(asCode(code as string));
  });

  test("the otp_issued event carries the expiry and no code: exactly parcel, coproperty, unit, instant and expiry", async () => {
    const reg = await call("POST", "/v1/parcels", { recipient_unit: unitCode() });
    const id = ((await reg.json()) as { id: string }).id;
    await call("POST", `/v1/parcels/${id}/notify`);

    const rows = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute(sql`select payload from event_store where stream_id = ${`parcel:${id}`} and type = 'porteria.parcel.otp_issued.v1'`),
    );
    expect(rows).toHaveLength(1);
    const payload = (rows[0] as { payload: Record<string, unknown> }).payload;
    expect(Object.keys(payload).sort()).toEqual(["coproperty_id", "occurred_at", "otp_expires_at", "parcel_id", "unit_id"]);
  });

  test("deliver with the code: the code stays out of parcel_event, event_store, the parcel row and the logs", async () => {
    const reg = await call("POST", "/v1/parcels", { recipient_unit: unitCode() });
    const id = ((await reg.json()) as { id: string }).id;
    await call("POST", `/v1/parcels/${id}/notify`);
    const code = codes.get(id) as string;

    const res = await call(
      "PATCH",
      `/v1/parcels/${id}/deliver`,
      { delivered_to_person: "Persona de prueba", proof: { method: "otp", otp_code: code } },
      crypto.randomUUID(),
    );
    expect(res.status).toBe(200);
    expect(await res.text()).not.toMatch(asCode(code));

    for (const text of await persistedText(id)) expect(text).not.toMatch(asCode(code));
    expect(logged.join("\n")).not.toMatch(asCode(code));
  });
});
