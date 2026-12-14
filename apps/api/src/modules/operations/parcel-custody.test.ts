// M4 custody routes against Postgres: notify, deliver (OTP and signature), return. Covers the role matrix, OTP refusal and
// lock, idempotency on Idempotency-Key, cross-tenant refusal, and that event payloads carry no recipient data (RN-9).
// Runs only when TEST_DATABASE_URL is set. No manual grants.
import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import { env } from "../../env.ts";
import { parcel } from "../../db/schema.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { notifyParcel, deliverParcel, returnParcel } from "./parcel-custody.ts";
import { hashOtp } from "./parcel-otp.ts";
import { setParcelOtpDelivery, type ParcelOtpDelivery } from "./parcel-otp-delivery.ts";
import { resetOperationsFixtures } from "./fixture-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const RESIDENT_NAME = "Carolina Ruiz Mejía";

type Json = Record<string, unknown>;

function call(method: string, path: string, opts: { user?: string; coproperty?: string; body?: unknown; key?: string | null } = {}): Request {
  const headers: Record<string, string> = {
    "x-coproperty-id": opts.coproperty ?? DEV_COPROPERTY_A,
    "x-dev-user-id": opts.user ?? DEV_USER_DELTA,
    "content-type": "application/json",
  };
  if (opts.key) headers["idempotency-key"] = opts.key;
  return new Request(`http://localhost${path}`, {
    method,
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
}

const app = createApp();
const uuid = () => crypto.randomUUID();
const unitCode = (base: string) => `${base}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/** Registers a parcel as portería of A and returns its id. */
async function registerParcel(code = unitCode("6")): Promise<string> {
  const res = await app.handle(call("POST", "/v1/parcels", { body: { recipient_unit: code } }));
  expect(res.status).toBe(201);
  return ((await res.json()) as Json).id as string;
}

/** Notifies as portería of A. */
async function notify(id: string, user = DEV_USER_DELTA, coproperty = DEV_COPROPERTY_A): Promise<Response> {
  return app.handle(call("POST", `/v1/parcels/${id}/notify`, { user, coproperty }));
}

/** Codes handed to the resident's delivery port, by parcel id. The port is the only place the plain code exists. */
const delivered = new Map<string, string>();
const captureDelivery: ParcelOtpDelivery = {
  async send({ parcelId, code }) {
    delivered.set(parcelId, code);
  },
};

/** The OTP the resident receives: the code captured by the delivery port on notify. Test-only read. */
async function otpOf(id: string): Promise<string> {
  const code = delivered.get(id);
  expect(code).toMatch(/^[0-9]{6}$/);
  return code as string;
}

async function eventTypes(id: string): Promise<string[]> {
  const rows = await ownerTx(DEV_COPROPERTY_A, (tx) =>
    tx.execute(sql`select type from event_store where stream_id = ${`parcel:${id}`} order by stream_version`),
  );
  return rows.map((r) => (r as { type: string }).type);
}

async function custodyRows(id: string): Promise<number> {
  const rows = await ownerTx(DEV_COPROPERTY_A, (tx) =>
    tx.execute(sql`select count(*)::int as n from parcel_event where parcel_id = ${id} and to_status in ('delivered', 'returned')`),
  );
  return (rows[0] as { n: number }).n;
}

function deliverBody(code: string) {
  return { delivered_to_person: RESIDENT_NAME, proof: { method: "otp", otp_code: code } };
}

function deliver(id: string, body: unknown, opts: { key?: string | null; user?: string; coproperty?: string } = {}): Promise<Response> {
  return app.handle(
    call("PATCH", `/v1/parcels/${id}/deliver`, {
      body,
      key: opts.key === undefined ? uuid() : opts.key,
      user: opts.user,
      coproperty: opts.coproperty,
    }),
  );
}

function returnParcelHttp(id: string, body: unknown, opts: { key?: string | null; user?: string; coproperty?: string } = {}): Promise<Response> {
  return app.handle(
    call("PATCH", `/v1/parcels/${id}/return`, {
      body,
      key: opts.key === undefined ? uuid() : opts.key,
      user: opts.user ?? DEV_USER_ALPHA,
      coproperty: opts.coproperty,
    }),
  );
}

/** Marks a parcel's OTP as expired through the owner connection (fixture only). */
async function expireOtp(id: string): Promise<void> {
  await ownerTx(DEV_COPROPERTY_A, (tx) =>
    tx.update(parcel).set({ otpExpiresAt: new Date(Date.now() - 1000) }).where(and(eq(parcel.copropertyId, DEV_COPROPERTY_A), eq(parcel.id, id))),
  );
}

describe.skipIf(!DB_TESTS)("M4 custody routes (Postgres)", () => {
  beforeEach(async () => {
    resetDevTenantStore();
    delivered.clear();
    setParcelOtpDelivery(captureDelivery);
    await resetOperationsFixtures();
  });

  afterAll(() => setParcelOtpDelivery(undefined));

  test("notify: portería notifies once, the OTP is stored only as a hash and emitted as a domain event", async () => {
    const id = await registerParcel();
    const res = await notify(id);
    expect(res.status).toBe(200);
    const body = (await res.json()) as Json;
    expect(body).toMatchObject({ id, status: "notified" });
    expect(JSON.stringify(body)).not.toMatch(/otp/i);

    const code = await otpOf(id);
    expect(code).toMatch(/^[0-9]{6}$/);
    const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select({ otpHash: parcel.otpHash }).from(parcel).where(eq(parcel.id, id)),
    );
    expect(row?.otpHash).toBe(hashOtp(env.PARCEL_OTP_PEPPER, DEV_COPROPERTY_A, id, code));
    expect(row?.otpHash).not.toBe(code);
    expect(await eventTypes(id)).toEqual(["porteria.parcel.received.v1", "porteria.parcel.notified.v1", "porteria.parcel.otp_issued.v1"]);
  });

  test("notify is idempotent: a repeat answers 200 and sends nothing again (RN-4)", async () => {
    const id = await registerParcel();
    expect((await notify(id)).status).toBe(200);
    const again = await notify(id);
    expect(again.status).toBe(200);
    expect(((await again.json()) as Json).status).toBe("notified");
    expect(await eventTypes(id)).toHaveLength(3);
  });

  test("notify by admin_ph is allowed; by residente is 403 and changes nothing", async () => {
    const id = await registerParcel();
    expect((await notify(id, DEV_USER_ALPHA)).status).toBe(200);
    const other = await registerParcel();
    const denied = await notify(other, DEV_USER_ZETA);
    expect(denied.status).toBe(403);
    expect(((await denied.json()) as Json).error).toBe("forbidden_role");
    expect(await eventTypes(other)).toEqual(["porteria.parcel.received.v1"]);
  });

  test("notify a parcel that does not exist in the coproperty answers 404", async () => {
    const res = await app.handle(call("POST", `/v1/parcels/pkg-${uuid()}/notify`));
    expect(res.status).toBe(404);
    expect(((await res.json()) as Json).error).toBe("parcel_not_found");
  });

  test("deliver with the correct OTP: 200, delivered, the name is stored but never in an event (RN-9)", async () => {
    const id = await registerParcel();
    await notify(id);
    const code = await otpOf(id);
    const res = await deliver(id, deliverBody(code));
    expect(res.status).toBe(200);
    expect(((await res.json()) as Json)).toMatchObject({ id, status: "delivered" });

    const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select({ name: parcel.deliveredToPerson, method: parcel.deliveryProofMethod }).from(parcel).where(eq(parcel.id, id)),
    );
    expect(row).toEqual({ name: RESIDENT_NAME, method: "otp" });
    const payloads = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute(sql`select payload::text as p from event_store where stream_id = ${`parcel:${id}`}`),
    );
    for (const p of payloads) expect((p as { p: string }).p).not.toContain("Carolina");
    expect(await eventTypes(id)).toContain("porteria.parcel.delivered.v1");
  });

  test("a wrong OTP is refused, counted, and after three attempts the OTP is locked even for the right code", async () => {
    const id = await registerParcel();
    await notify(id);
    const code = await otpOf(id);
    for (const wrong of wrongCodes(code).slice(0, 2)) {
      const r = await deliver(id, deliverBody(wrong));
      expect(r.status).toBe(400);
      expect(((await r.json()) as Json).error).toBe("otp_invalid");
    }
    const third = await deliver(id, deliverBody(wrongCodes(code)[2]!));
    expect(third.status).toBe(423);
    expect(((await third.json()) as Json).error).toBe("otp_locked");
    const right = await deliver(id, deliverBody(code));
    expect(right.status).toBe(423);
    expect(await custodyRows(id)).toBe(0);
  });

  test("an expired OTP is refused with 400 otp_expired and the parcel stays notified", async () => {
    const id = await registerParcel();
    await notify(id);
    const code = await otpOf(id);
    await expireOtp(id);
    const res = await deliver(id, deliverBody(code));
    expect(res.status).toBe(400);
    expect(((await res.json()) as Json).error).toBe("otp_expired");
    expect(await custodyRows(id)).toBe(0);
  });

  test("signature proof: the reference is stored, the image is not, and the parcel is delivered", async () => {
    const id = await registerParcel();
    await notify(id);
    const res = await deliver(id, { delivered_to_person: RESIDENT_NAME, proof: { method: "signature", signature_ref: "sig-ref-7781" } });
    expect(res.status).toBe(200);
    const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select({ ref: parcel.signatureRef, method: parcel.deliveryProofMethod }).from(parcel).where(eq(parcel.id, id)),
    );
    expect(row).toEqual({ ref: "sig-ref-7781", method: "signature" });
  });

  test("deliver without a proof or without the recipient is 400 delivery_proof_required (RN-3)", async () => {
    const id = await registerParcel();
    await notify(id);
    const noProof = await deliver(id, { delivered_to_person: RESIDENT_NAME });
    expect(noProof.status).toBe(400);
    expect(((await noProof.json()) as Json).error).toBe("delivery_proof_required");
    const noName = await deliver(id, { proof: { method: "signature", signature_ref: "x" } });
    expect(((await noName.json()) as Json).error).toBe("delivery_proof_required");
  });

  test("deliver without an Idempotency-Key is 400 validation_error", async () => {
    const id = await registerParcel();
    await notify(id);
    const code = await otpOf(id);
    const res = await deliver(id, deliverBody(code), { key: null });
    expect(res.status).toBe(400);
    expect(((await res.json()) as Json).error).toBe("validation_error");
  });

  test("deliver replayed with the same key answers 200 and writes no second move; another key is 409", async () => {
    const id = await registerParcel();
    await notify(id);
    const code = await otpOf(id);
    const key = uuid();
    expect((await deliver(id, deliverBody(code), { key })).status).toBe(200);
    const replay = await deliver(id, deliverBody(code), { key });
    expect(replay.status).toBe(200);
    expect(((await replay.json()) as Json).status).toBe("delivered");
    expect(await custodyRows(id)).toBe(1);

    const other = await deliver(id, deliverBody(code), { key: uuid() });
    expect(other.status).toBe(409);
    expect(((await other.json()) as Json).error).toBe("invalid_transition");
  });

  test("role matrix: admin_ph cannot deliver; portería cannot return", async () => {
    const id = await registerParcel();
    await notify(id);
    const code = await otpOf(id);
    const adminDeliver = await deliver(id, deliverBody(code), { user: DEV_USER_ALPHA });
    expect(adminDeliver.status).toBe(403);
    const porteriaReturn = await app.handle(call("PATCH", `/v1/parcels/${id}/return`, { body: { reason: "otro" }, key: uuid() }));
    expect(porteriaReturn.status).toBe(403);
    expect(await custodyRows(id)).toBe(0);
  });

  test("return by admin_ph: 200 returned with a reason; replay with the same key is 200; a received parcel is 409", async () => {
    const id = await registerParcel();
    await notify(id);
    const key = uuid();
    const res = await returnParcelHttp(id, { reason: "plazo_vencido" }, { key });
    expect(res.status).toBe(200);
    expect(((await res.json()) as Json).status).toBe("returned");
    expect((await returnParcelHttp(id, { reason: "plazo_vencido" }, { key })).status).toBe(200);
    expect(await custodyRows(id)).toBe(1);
    expect(await eventTypes(id)).toContain("porteria.parcel.returned.v1");

    const fresh = await registerParcel();
    const early = await returnParcelHttp(fresh, { reason: "rechazo" });
    expect(early.status).toBe(409);
    expect(((await early.json()) as Json).error).toBe("invalid_transition");
  });

  test("return rejects an unknown reason with 400 and reusing a key on another parcel is 409 idempotency_key_conflict", async () => {
    const a = await registerParcel();
    await notify(a);
    expect((await returnParcelHttp(a, { reason: "inventado" })).status).toBe(400);

    const key = uuid();
    expect((await returnParcelHttp(a, { reason: "otro" }, { key })).status).toBe(200);
    const b = await registerParcel();
    await notify(b);
    const clash = await returnParcelHttp(b, { reason: "otro" }, { key });
    expect(clash.status).toBe(409);
    expect(((await clash.json()) as Json).error).toBe("idempotency_key_conflict");
  });

  test("cross-tenant over HTTP: a user with no membership in B is refused by the tenant guard, and A's parcel is untouched", async () => {
    const id = await registerParcel();
    await notify(id);
    const code = await otpOf(id);
    const n = await notify(id, DEV_USER_ALPHA, DEV_COPROPERTY_B);
    expect(n.status).toBe(403);
    expect(((await n.json()) as Json).error).toBe("forbidden_coproperty");
    const d = await deliver(id, deliverBody(code), { user: DEV_USER_DELTA, coproperty: DEV_COPROPERTY_B });
    expect(d.status).toBe(403);
    expect(await custodyRows(id)).toBe(0);
  });

  test("store-level cross-tenant: a porteria context of B gets not_found for A's parcel, from every custody move", async () => {
    const id = await registerParcel();
    const ctxB = { userId: DEV_USER_ALPHA, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, copropertyId: DEV_COPROPERTY_B, roles: [Role.PORTERIA, Role.ADMIN_PH] };
    expect((await notifyParcel(ctxB, id, env.PARCEL_OTP_PEPPER, new Date())).kind).toBe("not_found");
    const deliverRes = await deliverParcel(ctxB, id, { deliveredToPerson: RESIDENT_NAME, proof: { method: "signature", signatureRef: "r" }, clientEventId: uuid() }, env.PARCEL_OTP_PEPPER, new Date());
    expect(deliverRes.kind).toBe("not_found");
    expect((await returnParcel(ctxB, id, { reason: "otro", clientEventId: uuid() }, new Date())).kind).toBe("not_found");
  });
});

/** Three codes that differ from `code`, for attempt-limit tests. */
function wrongCodes(code: string): string[] {
  const out: string[] = [];
  for (let n = 0; out.length < 3; n++) {
    const candidate = String((Number(code) + 1 + n) % 1_000_000).padStart(6, "0");
    if (candidate !== code) out.push(candidate);
  }
  return out;
}
