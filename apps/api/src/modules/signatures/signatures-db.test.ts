// M36 signature envelope over HTTP and Postgres (#540, #541, #542): ordered signers and the turn rule,
// OTP hash/TTL/single use/410, envelope lifecycle, sealed evidence package and tenant isolation.
// Needs TEST_DATABASE_URL (migrations applied; scripts/test-db.sh).
import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { and, eq } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { eventStore, signEnvelope, signEvidence, signSigner } from "../../db/schema.ts";
import { env } from "../../env.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_BETA,
  DEV_USER_EPSILON,
  DEV_USER_GAMMA,
  DEV_USER_LAMBDA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { db } from "../../db/client.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { expireSignEnvelope } from "./store.ts";
import { resetSignFixtures, seedSignatureFixtures } from "./fixture-store.ts";
import { hashSignOtp, SIGN_OTP_POLICY } from "./otp.ts";
import {
  currentSignatureOtpDelivery,
  setSignatureOtpDelivery,
  type SignatureOtpDeliveryInput,
} from "./otp-delivery.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

const app = createApp();
const ORIGINAL_HASH = "a".repeat(64);
const FUTURE = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

let delivered: SignatureOtpDeliveryInput[] = [];

function lastCode(): string {
  const input = delivered[delivered.length - 1];
  if (!input) throw new Error("no OTP delivered");
  return input.code;
}

function headers(userId: string, copropertyId = DEV_COPROPERTY_A): Record<string, string> {
  return {
    "x-dev-user-id": userId,
    "x-coproperty-id": copropertyId,
    "user-agent": "bun-test-agent",
    "x-real-ip": "203.0.113.10",
  };
}

function req(
  method: string,
  path: string,
  body?: unknown,
  userId: string = DEV_USER_GAMMA,
  copropertyId: string = DEV_COPROPERTY_A,
): Request {
  const all = headers(userId, copropertyId);
  if (body !== undefined) all["content-type"] = "application/json";
  return new Request(`http://localhost${path}`, {
    method,
    headers: all,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

type EnvelopeBody = { envelope?: { id: string; status: string; order: string; signers: { person_id: string; order_index: number; status: string }[] }; error?: string };

async function createEnvelope(
  over: Record<string, unknown> = {},
  userId: string = DEV_USER_GAMMA,
  copropertyId: string = DEV_COPROPERTY_A,
) {
  const res = await app.handle(
    req(
      "POST",
      "/v1/sign/envelopes",
      {
        document_sha256: ORIGINAL_HASH,
        order: "sequential",
        expires_at: FUTURE,
        signers: [
          { person_id: userId, order_index: 1 },
          { person_id: DEV_USER_LAMBDA, order_index: 2 },
        ],
        ...over,
      },
      userId,
      copropertyId,
    ),
  );
  return { res, body: (await res.json()) as EnvelopeBody };
}

async function sentEnvelope(over: Record<string, unknown> = {}): Promise<string> {
  const { res, body } = await createEnvelope(over);
  expect(res.status).toBe(201);
  const id = body.envelope?.id ?? "";
  const sent = await app.handle(req("POST", `/v1/sign/envelopes/${id}/send`));
  expect(sent.status).toBe(200);
  return id;
}

async function issueOtp(id: string, userId: string = DEV_USER_GAMMA): Promise<Response> {
  return app.handle(req("POST", `/v1/sign/envelopes/${id}/otp`, undefined, userId));
}

async function sign(id: string, otp: string, userId: string = DEV_USER_GAMMA): Promise<Response> {
  return app.handle(
    req(
      "POST",
      `/v1/sign/envelopes/${id}/sign`,
      { otp, signature: { kind: "typed", ref: "sig-ref-1" } },
      userId,
    ),
  );
}

function signerWhere(envelopeId: string, personId: string) {
  return and(eq(signSigner.copropertyId, DEV_COPROPERTY_A), eq(signSigner.envelopeId, envelopeId), eq(signSigner.personId, personId));
}

describe.skipIf(!DB_TESTS)("M36 signature envelope (HTTP + Postgres)", () => {
  beforeEach(async () => {
    resetDevTenantStore();
    delivered = [];
    setSignatureOtpDelivery({
      async send(input) {
        delivered.push(input);
      },
    });
    await resetSignFixtures();
  });

  afterAll(async () => {
    setSignatureOtpDelivery(undefined);
    expect(currentSignatureOtpDelivery()).not.toBeUndefined();
    await resetSignFixtures();
  });

  test("#540: create persists the envelope and its ordered signers", async () => {
    const { res, body } = await createEnvelope({ order: "hybrid" });
    expect(res.status).toBe(201);
    expect(body.envelope).toMatchObject({ status: "draft", order: "hybrid" });
    const id = body.envelope?.id ?? "";
    const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(signEnvelope).where(eq(signEnvelope.id, id)),
    );
    expect(row).toMatchObject({ status: "draft", signatureOrder: "hybrid", documentSha256: ORIGINAL_HASH });
    const signers = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(signSigner).where(eq(signSigner.envelopeId, id)).orderBy(signSigner.orderIndex),
    );
    expect(signers.map((s) => [s.personId, s.orderIndex, s.status])).toEqual([
      [DEV_USER_GAMMA, 1, "pending"],
      [DEV_USER_LAMBDA, 2, "pending"],
    ]);
  });

  test("#540: duplicate signer, repeated sequential index and empty list are 422", async () => {
    const dup = await createEnvelope({
      signers: [
        { person_id: DEV_USER_GAMMA, order_index: 1 },
        { person_id: DEV_USER_GAMMA, order_index: 2 },
      ],
    });
    expect(dup.res.status).toBe(422);
    expect(dup.body.error).toBe("duplicate_signer");

    const repeated = await createEnvelope({
      signers: [
        { person_id: DEV_USER_GAMMA, order_index: 1 },
        { person_id: DEV_USER_LAMBDA, order_index: 1 },
      ],
    });
    expect(repeated.res.status).toBe(422);
    expect(repeated.body.error).toBe("invalid_signer_order");

    const empty = await createEnvelope({ signers: [] });
    expect(empty.res.status).toBe(422);
    expect(empty.body.error).toBe("validation_failed");
  });

  test("#540: parallel accepts repeated indices, so any signer may start", async () => {
    const id = await sentEnvelope({
      order: "parallel",
      signers: [
        { person_id: DEV_USER_GAMMA, order_index: 1 },
        { person_id: DEV_USER_LAMBDA, order_index: 1 },
      ],
    });
    const otp = await issueOtp(id, DEV_USER_LAMBDA);
    expect(otp.status).toBe(201);
    const res = await sign(id, lastCode(), DEV_USER_LAMBDA);
    expect(res.status).toBe(200);
  });

  test("#540: a signer outside their turn gets 409 on OTP and on sign", async () => {
    const id = await sentEnvelope();
    const otp = await issueOtp(id, DEV_USER_LAMBDA);
    expect(otp.status).toBe(409);
    expect(((await otp.json()) as { error: string }).error).toBe("signer_turn_not_open");

    const res = await sign(id, "000000", DEV_USER_LAMBDA);
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: string }).error).toBe("signer_turn_not_open");
  });

  test("#540: a council member who is not a signer gets 403 signer_not_found", async () => {
    const id = await sentEnvelope({
      signers: [{ person_id: DEV_USER_GAMMA, order_index: 1 }],
    });
    const otp = await issueOtp(id, DEV_USER_LAMBDA);
    expect(otp.status).toBe(403);
    expect(((await otp.json()) as { error: string }).error).toBe("signer_not_found");
  });

  test("#541: send moves draft to sent; twice is 409 and a non-creator is 403", async () => {
    const { body } = await createEnvelope();
    const id = body.envelope?.id ?? "";
    const notCreator = await app.handle(req("POST", `/v1/sign/envelopes/${id}/send`, undefined, DEV_USER_LAMBDA));
    expect(notCreator.status).toBe(403);
    expect(((await notCreator.json()) as { error: string }).error).toBe("forbidden_role");
    const first = await app.handle(req("POST", `/v1/sign/envelopes/${id}/send`));
    expect(first.status).toBe(200);
    expect(((await first.json()) as EnvelopeBody).envelope?.status).toBe("sent");
    const second = await app.handle(req("POST", `/v1/sign/envelopes/${id}/send`));
    expect(second.status).toBe(409);
    expect(((await second.json()) as { error: string }).error).toBe("envelope_not_draft");
  });

  test("#541: the OTP is stored only as a hash and never enters a row or an event", async () => {
    const id = await sentEnvelope();
    const res = await issueOtp(id);
    expect(res.status).toBe(201);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.otp).toBeUndefined();
    expect(typeof body.otp_expires_at).toBe("string");
    const code = lastCode();
    expect(code).toMatch(/^\d{6}$/);

    const [signer] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(signSigner).where(signerWhere(id, DEV_USER_GAMMA)),
    );
    expect(signer?.otpHash).toMatch(/^[0-9a-f]{64}$/);
    expect(signer?.otpHash).not.toBe(code);
    expect(signer?.otpHash).toBe(
      hashSignOtp(env.SIGNATURE_OTP_PEPPER, {
        copropertyId: DEV_COPROPERTY_A,
        envelopeId: id,
        signerId: DEV_USER_GAMMA,
        code,
      }),
    );
    const events = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(eventStore).where(eq(eventStore.streamId, `sign:${DEV_COPROPERTY_A}`)),
    );
    expect(events.length).toBeGreaterThan(0);
    for (const event of events) expect(JSON.stringify(event.payload)).not.toContain(code);
  });

  test("#541: a reissued OTP invalidates the previous code", async () => {
    const id = await sentEnvelope();
    await issueOtp(id);
    const first = lastCode();
    await issueOtp(id);
    const second = lastCode();
    expect(second).not.toBe(first);

    const stale = await sign(id, first);
    expect(stale.status).toBe(401);
    const fresh = await sign(id, second);
    expect(fresh.status).toBe(200);
  });

  test("#541: a wrong OTP is 401 and keeps the attempt; the right one then signs", async () => {
    const id = await sentEnvelope();
    await issueOtp(id);
    const code = lastCode();
    const wrong = String((Number(code) + 1) % 1_000_000).padStart(6, "0");
    const bad = await sign(id, wrong);
    expect(bad.status).toBe(401);
    expect(((await bad.json()) as { error: string }).error).toBe("otp_invalid");
    const [after] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(signSigner).where(signerWhere(id, DEV_USER_GAMMA)),
    );
    expect(after?.otpAttempts).toBe(1);

    const ok = await sign(id, code);
    expect(ok.status).toBe(200);
    expect(((await ok.json()) as EnvelopeBody).envelope?.status).toBe("partially_signed");
  });

  test("#541: an expired OTP is 410 otp_expired (T-6)", async () => {
    const id = await sentEnvelope();
    await issueOtp(id);
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.update(signSigner).set({ otpExpiresAt: new Date(Date.now() - 1000) }).where(signerWhere(id, DEV_USER_GAMMA)),
    );
    const res = await sign(id, lastCode());
    expect(res.status).toBe(410);
    expect(((await res.json()) as { error: string }).error).toBe("otp_expired");
  });

  test("#541: a used OTP is 401 otp_invalid and exhausted attempts are 429", async () => {
    const id = await sentEnvelope();
    await issueOtp(id);
    const code = lastCode();
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.update(signSigner).set({ otpUsedAt: new Date() }).where(signerWhere(id, DEV_USER_GAMMA)),
    );
    const used = await sign(id, code);
    expect(used.status).toBe(401);

    await issueOtp(id);
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.update(signSigner).set({ otpAttempts: SIGN_OTP_POLICY.maxAttempts }).where(signerWhere(id, DEV_USER_GAMMA)),
    );
    const locked = await sign(id, lastCode());
    expect(locked.status).toBe(429);
    expect(((await locked.json()) as { error: string }).error).toBe("otp_attempts_exceeded");
  });

  test("#541/#542: the sequential flow completes and the evidence package is sealed (T-7)", async () => {
    const id = await sentEnvelope();
    await issueOtp(id, DEV_USER_GAMMA);
    const first = await sign(id, lastCode(), DEV_USER_GAMMA);
    expect(first.status).toBe(200);
    expect(((await first.json()) as EnvelopeBody).envelope?.status).toBe("partially_signed");

    // Same signer again: already signed, before any OTP check.
    const again = await sign(id, "000000", DEV_USER_GAMMA);
    expect(again.status).toBe(409);
    expect(((await again.json()) as { error: string }).error).toBe("already_signed");

    await issueOtp(id, DEV_USER_LAMBDA);
    const second = await sign(id, lastCode(), DEV_USER_LAMBDA);
    expect(second.status).toBe(200);
    expect(((await second.json()) as EnvelopeBody).envelope?.status).toBe("completed");

    const evidence = await app.handle(
      req("GET", `/v1/sign/envelopes/${id}/evidence-package`, undefined, DEV_USER_EPSILON),
    );
    expect(evidence.status).toBe(200);
    const pkg = ((await evidence.json()) as {
      evidence_package: {
        original_pdf_sha256: string;
        sealed_pdf_sha256: string;
        signatures: { otp_hash: string; ip_hash: string; user_agent_hash: string; signed_at: string }[];
      };
    }).evidence_package;
    expect(pkg.original_pdf_sha256).toBe(ORIGINAL_HASH);
    expect(pkg.sealed_pdf_sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(pkg.signatures).toHaveLength(2);
    for (const sig of pkg.signatures) {
      expect(sig.otp_hash).toMatch(/^[0-9a-f]{64}$/);
      expect(sig.ip_hash).toMatch(/^[0-9a-f]{64}$/);
      expect(sig.user_agent_hash).toMatch(/^[0-9a-f]{64}$/);
      expect(typeof sig.signed_at).toBe("string");
    }
    const text = JSON.stringify(pkg);
    for (const input of delivered) expect(text).not.toContain(input.code);
    const [evidenceRow] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(signEvidence).where(eq(signEvidence.envelopeId, id)),
    );
    expect(evidenceRow?.sealedPdfSha256).toBe(pkg.sealed_pdf_sha256);
  });

  test("#542: the evidence package is refused before completion (409 signature_not_completed)", async () => {
    const id = await sentEnvelope();
    const res = await app.handle(
      req("GET", `/v1/sign/envelopes/${id}/evidence-package`, undefined, DEV_USER_EPSILON),
    );
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: string }).error).toBe("signature_not_completed");
  });

  test("#541: decline ends the envelope and later signatures are 409 envelope_closed", async () => {
    const id = await sentEnvelope();
    const res = await app.handle(
      req("POST", `/v1/sign/envelopes/${id}/decline`, { reason: "No aplica" }, DEV_USER_LAMBDA),
    );
    expect(res.status).toBe(200);
    expect(((await res.json()) as EnvelopeBody).envelope?.status).toBe("declined");
    const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(signEnvelope).where(eq(signEnvelope.id, id)),
    );
    expect(row?.declinedAt).not.toBeNull();
    expect(row?.declineReason).toBe("No aplica");

    const late = await sign(id, "000000", DEV_USER_GAMMA);
    expect(late.status).toBe(409);
    expect(((await late.json()) as { error: string }).error).toBe("envelope_closed");
  });

  test("#541: an expired envelope refuses signatures and the expiry act closes it", async () => {
    const id = await sentEnvelope();
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx
        .update(signEnvelope)
        .set({ expiresAt: new Date(Date.now() - 1000), createdAt: new Date(Date.now() - 86_400_000) })
        .where(eq(signEnvelope.id, id)),
    );
    const res = await sign(id, "000000", DEV_USER_GAMMA);
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: string }).error).toBe("envelope_expired");

    const record = await expireSignEnvelope(
      {
        userId: DEV_USER_GAMMA,
        copropertyId: DEV_COPROPERTY_A,
        managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
        roles: ["presidente_consejo"],
      },
      id,
      new Date(),
    );
    expect(record.status).toBe("expired");
  });

  test("#541: a malformed envelope id is 404, not a database error", async () => {
    const otp = await app.handle(req("POST", "/v1/sign/envelopes/not-a-uuid/otp"));
    expect(otp.status).toBe(404);
    const evidence = await app.handle(
      req("GET", "/v1/sign/envelopes/not-a-uuid/evidence-package", undefined, DEV_USER_EPSILON),
    );
    expect(evidence.status).toBe(404);
  });

  test("#541: tenant A never reads or moves B's envelope (T-10, RLS)", async () => {
    const inB = await createEnvelope({}, DEV_USER_BETA, DEV_COPROPERTY_B);
    expect(inB.res.status).toBe(201);
    const idB = inB.body.envelope?.id ?? "";
    const ctxA: TenantContext = {
      userId: DEV_USER_GAMMA,
      copropertyId: DEV_COPROPERTY_A,
      managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
      roles: ["presidente_consejo"],
    };
    const seen = await withTenantContext(ctxA, (tx) =>
      tx.select().from(signEnvelope).where(eq(signEnvelope.id, idB)),
    );
    expect(seen).toEqual([]);
    const seenSigners = await withTenantContext(ctxA, (tx) =>
      tx.select().from(signSigner).where(eq(signSigner.envelopeId, idB)),
    );
    expect(seenSigners).toEqual([]);
    const moved = await withTenantContext(ctxA, (tx) =>
      tx
        .update(signEnvelope)
        .set({ status: "voided" })
        .where(eq(signEnvelope.id, idB))
        .returning({ id: signEnvelope.id }),
    );
    expect(moved).toEqual([]);
    await expect(
      withTenantContext(ctxA, (tx) =>
        tx.insert(signSigner).values({
          copropertyId: DEV_COPROPERTY_B,
          envelopeId: idB,
          personId: "intruder",
          orderIndex: 9,
        }),
      ),
    ).rejects.toThrow();

    // The HTTP read of B's envelope with B's header stays a 404 for a member of B who is not its reader role holder.
    const res = await app.handle(
      req("GET", `/v1/sign/envelopes/${idB}/evidence-package`, undefined, DEV_USER_BETA, DEV_COPROPERTY_B),
    );
    expect(res.status).toBe(409); // BETA (admin_ph) reads it, but it is not completed: no evidence yet.
  });

  test("#542: the demo seed is idempotent and its sealed evidence is readable", async () => {
    await db.transaction((tx) => seedSignatureFixtures(tx, DEV_COPROPERTY_A));
    await db.transaction((tx) => seedSignatureFixtures(tx, DEV_COPROPERTY_A));
    const envelopes = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(signEnvelope).where(eq(signEnvelope.copropertyId, DEV_COPROPERTY_A)),
    );
    expect(envelopes).toHaveLength(1);
    const evidence = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(signEvidence).where(eq(signEvidence.copropertyId, DEV_COPROPERTY_A)),
    );
    expect(evidence).toHaveLength(1);
    const res = await app.handle(
      req("GET", `/v1/sign/envelopes/${envelopes[0]?.id ?? ""}/evidence-package`, undefined, DEV_USER_EPSILON),
    );
    expect(res.status).toBe(200);
  });
});
