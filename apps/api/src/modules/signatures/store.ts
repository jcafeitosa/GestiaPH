// M36 signature envelope persistence (#540, #541, #542): envelope lifecycle, ordered signers with the OTP
// state machine and the sealed evidence package. Every query runs in a tenant transaction (RLS FORCE,
// policy TO gestiaph_app), every change writes its governance event and its audit entry in the same
// transaction (M34 RN-5). The OTP code is never stored, never emitted and never logged: only its HMAC.
import { and, eq, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { signEnvelope, signEvidence, signSigner } from "../../db/schema.ts";
import { env } from "../../env.ts";
import { appendEvents, currentStreamVersion } from "../../events/event-store.ts";
import { copropertyCountryCode } from "../../tenant/country.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_GAMMA,
} from "../../tenant/dev-store.ts";
import { enterOwnerTenantScope, withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { appendAuditEntry, loadAuditChainKey } from "../compliance/audit-log.ts";
import {
  assertCanSendEnvelope,
  assertEnvelopeCreation,
  assertOtpUsable,
  assertSignerTurn,
  buildEvidencePackage,
  completeEnvelope,
  computeOtpExpiry,
  DomainError,
  expireEnvelopeIfDue,
  transitionEnvelope,
  type EnvelopeSigner,
  type EnvelopeStatus,
  type EvidencePackage,
  type SignatureOrder,
} from "../approvals-signature/domain.ts";
import { sealedPdfSha256 } from "./evidence.ts";
import { generateSignOtp, hashSignOtp, SIGN_OTP_POLICY, signOtpMatches } from "./otp.ts";

export type SignerRecord = {
  personId: string;
  orderIndex: number;
  status: "pending" | "signed" | "declined";
  signedAt: Date | null;
};

export type SignEnvelopeRecord = {
  id: string;
  status: EnvelopeStatus;
  order: SignatureOrder;
  documentId: string | null;
  approvalId: string | null;
  expiresAt: Date;
  createdBy: string;
  signers: SignerRecord[];
};

/** A signing attempt that failed on the OTP keeps its attempt counter: the caller commits it and answers the error. */
export type SignAttemptResult =
  | { ok: true; envelope: SignEnvelopeRecord }
  | { ok: false; code: string; message: string };

export class SignEnvelopeNotFoundError extends Error {}

export class SignForbiddenError extends Error {}

type EnvelopeRow = typeof signEnvelope.$inferSelect;
type SignerRow = typeof signSigner.$inferSelect;

const OPEN_STATUSES: readonly EnvelopeStatus[] = ["sent", "partially_signed"];

function toRecord(row: EnvelopeRow, signers: readonly SignerRow[]): SignEnvelopeRecord {
  return {
    id: row.id,
    status: row.status as EnvelopeStatus,
    order: row.signatureOrder as SignatureOrder,
    documentId: row.documentId,
    approvalId: row.approvalId,
    expiresAt: row.expiresAt,
    createdBy: row.createdBy,
    signers: signers.map((s) => ({
      personId: s.personId,
      orderIndex: s.orderIndex,
      status: s.status as SignerRecord["status"],
      signedAt: s.signedAt,
    })),
  };
}

/** Domain view of the signers: signed means the signer already completed their step. */
function envelopeSigners(signers: readonly SignerRow[]): EnvelopeSigner[] {
  return signers.map((s) => ({ personId: s.personId, orderIndex: s.orderIndex, signed: s.status === "signed" }));
}

async function appendSignEvent(
  tx: DbTx,
  ctx: TenantContext,
  events: { type: string; payload: Record<string, unknown> }[],
): Promise<void> {
  const streamId = `sign:${ctx.copropertyId}`;
  await appendEvents(tx, {
    copropertyId: ctx.copropertyId,
    countryCode: await copropertyCountryCode(tx, ctx.copropertyId),
    streamId,
    expectedVersion: await currentStreamVersion(tx, ctx.copropertyId, streamId),
    events: events.map((e) => ({ ...e, actorUserId: ctx.userId })),
  });
}

async function appendSignAudit(tx: DbTx, ctx: TenantContext, action: string, entityRef: string): Promise<void> {
  await appendAuditEntry(
    tx,
    ctx.copropertyId,
    {
      actorType: ctx.principalKind === "agent" ? "agent" : "user",
      actorId: ctx.userId,
      action,
      entityRef,
    },
    loadAuditChainKey(),
  );
}

async function loadForUpdate(
  tx: DbTx,
  ctx: TenantContext,
  envelopeId: string,
): Promise<{ row: EnvelopeRow; signers: SignerRow[] }> {
  const [row] = await tx
    .select()
    .from(signEnvelope)
    .where(and(eq(signEnvelope.copropertyId, ctx.copropertyId), eq(signEnvelope.id, envelopeId)))
    .for("update");
  if (!row) throw new SignEnvelopeNotFoundError();
  const signers = await tx
    .select()
    .from(signSigner)
    .where(and(eq(signSigner.copropertyId, ctx.copropertyId), eq(signSigner.envelopeId, envelopeId)))
    .orderBy(signSigner.orderIndex, signSigner.personId);
  return { row, signers };
}

function assertOpenEnvelope(status: EnvelopeStatus, expiresAt: Date, now: Date): void {
  if (status === "draft") throw new DomainError("envelope_not_draft", "Envelope ainda não foi enviado");
  if (!OPEN_STATUSES.includes(status)) throw new DomainError("envelope_closed", "Envelope já encerrado");
  if (now.getTime() >= expiresAt.getTime()) throw new DomainError("envelope_expired", "Envelope expirado");
}

function signerOf(signers: readonly SignerRow[], personId: string): SignerRow {
  const signer = signers.find((s) => s.personId === personId);
  if (!signer) throw new DomainError("signer_not_found", "Pessoa não é signatária deste envelope");
  return signer;
}

/** Creates a draft envelope with its ordered signers (RN-3). Validates order, distinct persons and expiry. */
export async function createSignEnvelope(
  ctx: TenantContext,
  input: {
    documentId?: string | null;
    approvalId?: string | null;
    documentSha256: string;
    order?: string;
    expiresAt: Date;
    signers: readonly { personId: string; orderIndex: number }[];
    now?: Date;
  },
): Promise<SignEnvelopeRecord> {
  const now = input.now ?? new Date();
  const order = input.order ?? "sequential";
  if (!/^[0-9a-f]{64}$/.test(input.documentSha256)) {
    throw new DomainError("invalid_hash", "Hash do documento deve ser SHA-256 hexadecimal minúsculo");
  }
  assertEnvelopeCreation({
    documentLocked: false,
    order,
    signers: input.signers.map((s) => ({ personId: s.personId, orderIndex: s.orderIndex, signed: false })),
  });
  if (!Number.isFinite(input.expiresAt.getTime()) || input.expiresAt.getTime() <= now.getTime()) {
    throw new DomainError("expiry_not_in_future", "Prazo de expiração deve ser futuro");
  }
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .insert(signEnvelope)
      .values({
        copropertyId: ctx.copropertyId,
        approvalId: input.approvalId ?? null,
        documentId: input.documentId ?? null,
        documentSha256: input.documentSha256,
        status: "draft",
        signatureOrder: order,
        expiresAt: input.expiresAt,
        createdBy: ctx.userId,
      })
      .returning();
    if (!row) throw new Error("create_sign_envelope_insert_returned_no_row");
    const signers = await tx
      .insert(signSigner)
      .values(
        input.signers.map((s) => ({
          copropertyId: ctx.copropertyId,
          envelopeId: row.id,
          personId: s.personId,
          orderIndex: s.orderIndex,
        })),
      )
      .returning();
    await appendSignEvent(tx, ctx, [
      {
        type: "sign.envelope.created.v1",
        payload: {
          sign_envelope_id: row.id,
          document_id: row.documentId,
          order: row.signatureOrder,
          signers_count: signers.length,
        },
      },
    ]);
    await appendSignAudit(tx, ctx, "sign.envelope.created", `sign_envelope:${row.id}`);
    return toRecord(row, signers);
  });
}

/** Sends a draft envelope: signers/order valid and expiry in the future (RN-3, RN-5). Creator only. */
export async function sendSignEnvelope(
  ctx: TenantContext,
  envelopeId: string,
  now: Date = new Date(),
): Promise<SignEnvelopeRecord> {
  return withTenantContext(ctx, async (tx) => {
    const { row, signers } = await loadForUpdate(tx, ctx, envelopeId);
    if (row.createdBy !== ctx.userId) throw new SignForbiddenError();
    const next = assertCanSendEnvelope({
      status: row.status as EnvelopeStatus,
      order: row.signatureOrder,
      signers: envelopeSigners(signers),
      sourceReady: true,
      expiresAt: row.expiresAt,
      now,
    });
    const [updated] = await tx
      .update(signEnvelope)
      .set({ status: next, sentAt: now })
      .where(and(eq(signEnvelope.copropertyId, ctx.copropertyId), eq(signEnvelope.id, envelopeId)))
      .returning();
    if (!updated) throw new Error("send_sign_envelope_update_returned_no_row");
    await appendSignEvent(tx, ctx, [
      { type: "sign.envelope.sent.v1", payload: { sign_envelope_id: envelopeId, expires_at: row.expiresAt.toISOString() } },
    ]);
    await appendSignAudit(tx, ctx, "sign.envelope.sent", `sign_envelope:${envelopeId}`);
    return toRecord(updated, signers);
  });
}

/**
 * Issues (or reissues) the caller's OTP: CSPRNG code, HMAC stored with its TTL and a zeroed attempt counter.
 * The plain code leaves this function for the delivery port only; it is never returned by the API, stored or
 * logged. Turn order applies here too: a signer outside their turn never gets an OTP (RN-3, #540).
 */
export async function issueSignerOtp(
  ctx: TenantContext,
  envelopeId: string,
  now: Date = new Date(),
): Promise<{ signerId: string; code: string; otpExpiresAt: Date }> {
  return withTenantContext(ctx, async (tx) => {
    const { row, signers } = await loadForUpdate(tx, ctx, envelopeId);
    assertOpenEnvelope(row.status as EnvelopeStatus, row.expiresAt, now);
    signerOf(signers, ctx.userId);
    assertSignerTurn(row.signatureOrder, envelopeSigners(signers), ctx.userId);
    const code = generateSignOtp();
    const otpExpiresAt = computeOtpExpiry(now, SIGN_OTP_POLICY.ttlSeconds);
    const otpHash = hashSignOtp(env.SIGNATURE_OTP_PEPPER, {
      copropertyId: ctx.copropertyId,
      envelopeId,
      signerId: ctx.userId,
      code,
    });
    await tx
      .update(signSigner)
      .set({ otpHash, otpExpiresAt, otpUsedAt: null, otpAttempts: 0 })
      .where(
        and(
          eq(signSigner.copropertyId, ctx.copropertyId),
          eq(signSigner.envelopeId, envelopeId),
          eq(signSigner.personId, ctx.userId),
        ),
      );
    await appendSignAudit(tx, ctx, "sign.otp.issued", `sign_envelope:${envelopeId}`);
    return { signerId: ctx.userId, code, otpExpiresAt };
  });
}

/**
 * Signs as the caller: turn check (RN-3), OTP hash comparison with TTL/single-use/attempt limit (RN-6),
 * then the envelope transition. The last signature seals the evidence package and completes the envelope
 * (RN-5, RN-11) in the same transaction.
 */
export async function signEnvelopeAsSigner(
  ctx: TenantContext,
  envelopeId: string,
  input: {
    otp: string;
    signatureKind: "drawn" | "typed" | "image";
    signatureRef?: string | null;
    ipHash: string;
    userAgentHash: string;
    now?: Date;
  },
): Promise<SignAttemptResult> {
  const now = input.now ?? new Date();
  return withTenantContext(ctx, async (tx) => {
    const { row, signers } = await loadForUpdate(tx, ctx, envelopeId);
    const status = row.status as EnvelopeStatus;
    assertOpenEnvelope(status, row.expiresAt, now);
    const signer = signerOf(signers, ctx.userId);
    assertSignerTurn(row.signatureOrder, envelopeSigners(signers), ctx.userId);

    if (signer.otpHash === null || signer.otpExpiresAt === null) {
      throw new DomainError("otp_invalid", "Nenhum OTP emitido para esta assinatura");
    }
    const candidate = hashSignOtp(env.SIGNATURE_OTP_PEPPER, {
      copropertyId: ctx.copropertyId,
      envelopeId,
      signerId: ctx.userId,
      code: input.otp,
    });
    const matches = signOtpMatches(signer.otpHash, candidate);
    try {
      assertOtpUsable({
        now,
        expiresAt: signer.otpExpiresAt,
        usedAt: signer.otpUsedAt,
        attempts: signer.otpAttempts,
        maxAttempts: SIGN_OTP_POLICY.maxAttempts,
        matches,
      });
    } catch (err) {
      if (err instanceof DomainError) {
        // A wrong code keeps its attempt: commit the counter and answer the error (a throw would roll it back).
        if (err.code === "otp_invalid" && !matches) {
          await tx
            .update(signSigner)
            .set({ otpAttempts: sql`${signSigner.otpAttempts} + 1` })
            .where(
              and(
                eq(signSigner.copropertyId, ctx.copropertyId),
                eq(signSigner.envelopeId, envelopeId),
                eq(signSigner.personId, ctx.userId),
              ),
            );
        }
        return { ok: false, code: err.code, message: err.message };
      }
      throw err;
    }

    const [signedSigner] = await tx
      .update(signSigner)
      .set({
        status: "signed",
        signedAt: now,
        otpUsedAt: now,
        ipHash: input.ipHash,
        userAgentHash: input.userAgentHash,
        signatureKind: input.signatureKind,
        signatureRef: input.signatureRef ?? null,
      })
      .where(
        and(
          eq(signSigner.copropertyId, ctx.copropertyId),
          eq(signSigner.envelopeId, envelopeId),
          eq(signSigner.personId, ctx.userId),
        ),
      )
      .returning();
    if (!signedSigner) throw new Error("sign_signer_update_returned_no_row");

    const signedSigners = signers.map((s) => (s.personId === ctx.userId ? signedSigner : s));
    const clock = { now, expiresAt: row.expiresAt };
    let nextStatus = transitionEnvelope(status, "sign", clock);
    const allSigned = signedSigners.every((s) => s.status === "signed");
    let sealedHash: string | null = null;
    if (allSigned) {
      sealedHash = sealedPdfSha256({
        envelopeId,
        originalPdfSha256: row.documentSha256,
        signatures: signedSigners.map((s) => ({
          otpHash: s.otpHash ?? "",
          ipHash: s.ipHash ?? "",
          userAgentHash: s.userAgentHash ?? "",
          signedAt: s.signedAt ?? now,
        })),
      });
      await tx.insert(signEvidence).values({
        copropertyId: ctx.copropertyId,
        envelopeId,
        originalPdfSha256: row.documentSha256,
        sealedPdfSha256: sealedHash,
        sealedAt: now,
      });
      nextStatus = completeEnvelope({
        status: nextStatus,
        signers: envelopeSigners(signedSigners),
        evidenceSealed: true,
      });
    }

    const [updated] = await tx
      .update(signEnvelope)
      .set({
        status: nextStatus,
        completedAt: nextStatus === "completed" ? now : null,
      })
      .where(and(eq(signEnvelope.copropertyId, ctx.copropertyId), eq(signEnvelope.id, envelopeId)))
      .returning();
    if (!updated) throw new Error("sign_envelope_update_returned_no_row");

    const events: { type: string; payload: Record<string, unknown> }[] = [
      {
        type: "sign.envelope.signed.v1",
        payload: { sign_envelope_id: envelopeId, order_index: signedSigner.orderIndex, new_status: nextStatus },
      },
    ];
    if (sealedHash !== null) {
      events.push({
        type: "sign.envelope.completed.v1",
        payload: { sign_envelope_id: envelopeId, sealed_pdf_sha256: sealedHash },
      });
    }
    await appendSignEvent(tx, ctx, events);
    await appendSignAudit(tx, ctx, "sign.envelope.signed", `sign_envelope:${envelopeId}`);
    if (sealedHash !== null) {
      await appendSignAudit(tx, ctx, "sign.envelope.completed", `sign_envelope:${envelopeId}`);
    }
    return { ok: true, envelope: toRecord(updated, signedSigners) };
  });
}

/** Declines as the caller (any open turn of the envelope ends it, RN-5). The reason stays in the row, not the event. */
export async function declineSignEnvelope(
  ctx: TenantContext,
  envelopeId: string,
  reason: string,
  now: Date = new Date(),
): Promise<SignEnvelopeRecord> {
  return withTenantContext(ctx, async (tx) => {
    const { row, signers } = await loadForUpdate(tx, ctx, envelopeId);
    const signer = signerOf(signers, ctx.userId);
    if (signer.status === "signed") throw new DomainError("already_signed", "Esta pessoa já assinou");
    const next = transitionEnvelope(row.status as EnvelopeStatus, "decline", { now, expiresAt: row.expiresAt });
    const [declinedSigner] = await tx
      .update(signSigner)
      .set({ status: "declined", declinedAt: now })
      .where(
        and(
          eq(signSigner.copropertyId, ctx.copropertyId),
          eq(signSigner.envelopeId, envelopeId),
          eq(signSigner.personId, ctx.userId),
        ),
      )
      .returning();
    if (!declinedSigner) throw new Error("decline_signer_update_returned_no_row");
    const [updated] = await tx
      .update(signEnvelope)
      .set({ status: next, declinedAt: now, declineReason: reason })
      .where(and(eq(signEnvelope.copropertyId, ctx.copropertyId), eq(signEnvelope.id, envelopeId)))
      .returning();
    if (!updated) throw new Error("decline_sign_envelope_update_returned_no_row");
    await appendSignEvent(tx, ctx, [
      { type: "sign.envelope.declined.v1", payload: { sign_envelope_id: envelopeId, has_reason: true } },
    ]);
    await appendSignAudit(tx, ctx, "sign.envelope.declined", `sign_envelope:${envelopeId}`);
    return toRecord(updated, signers.map((s) => (s.personId === ctx.userId ? declinedSigner : s)));
  });
}

/**
 * Sealed evidence package of a completed envelope (RN-11): the two PDF hashes and one entry per signature
 * with the OTP/IP/user-agent hashes. Never the OTP in clear, never a person identifier.
 */
export async function getSignEvidencePackage(
  ctx: TenantContext,
  envelopeId: string,
): Promise<EvidencePackage> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .select()
      .from(signEnvelope)
      .where(and(eq(signEnvelope.copropertyId, ctx.copropertyId), eq(signEnvelope.id, envelopeId)));
    if (!row) throw new SignEnvelopeNotFoundError();
    const [evidence] = await tx
      .select()
      .from(signEvidence)
      .where(and(eq(signEvidence.copropertyId, ctx.copropertyId), eq(signEvidence.envelopeId, envelopeId)));
    if (row.status !== "completed") {
      throw new DomainError("signature_not_completed", "Envelope ainda não concluído");
    }
    if (!evidence) throw new DomainError("evidence_not_sealed", "Evidência ainda não selada");
    const signers = await tx
      .select()
      .from(signSigner)
      .where(and(eq(signSigner.copropertyId, ctx.copropertyId), eq(signSigner.envelopeId, envelopeId)))
      .orderBy(signSigner.orderIndex, signSigner.personId);
    return buildEvidencePackage({
      status: row.status,
      originalPdfSha256: evidence.originalPdfSha256,
      sealedPdfSha256: evidence.sealedPdfSha256,
      signatures: signers
        .filter((s) => s.status === "signed")
        .map((s) => ({
          ipHash: s.ipHash ?? "",
          userAgentHash: s.userAgentHash ?? "",
          signedAt: s.signedAt ?? new Date(0),
          otpHash: s.otpHash ?? "",
        })),
    });
  });
}

/** Expires an open envelope whose deadline passed (RN-5). Idempotent; used by the expiry job and tests. */
export async function expireSignEnvelope(
  ctx: TenantContext,
  envelopeId: string,
  now: Date = new Date(),
): Promise<SignEnvelopeRecord> {
  return withTenantContext(ctx, async (tx) => {
    const { row, signers } = await loadForUpdate(tx, ctx, envelopeId);
    const next = expireEnvelopeIfDue(row.status as EnvelopeStatus, row.expiresAt, now);
    if (next === row.status) return toRecord(row, signers);
    const [updated] = await tx
      .update(signEnvelope)
      .set({ status: next })
      .where(and(eq(signEnvelope.copropertyId, ctx.copropertyId), eq(signEnvelope.id, envelopeId)))
      .returning();
    if (!updated) throw new Error("expire_sign_envelope_update_returned_no_row");
    await appendSignEvent(tx, ctx, [
      { type: "sign.envelope.expired.v1", payload: { sign_envelope_id: envelopeId, expires_at: row.expiresAt.toISOString() } },
    ]);
    await appendSignAudit(tx, ctx, "sign.envelope.expired", `sign_envelope:${envelopeId}`);
    return toRecord(updated, signers);
  });
}

/** Demo seed: one completed envelope with its signer and sealed evidence. Stable ids, idempotent. */
export async function seedSignatureFixtures(tx: DbTx, copropertyId: string): Promise<void> {
  await enterOwnerTenantScope(tx, copropertyId);
  const envelopeId = "e0000000-0000-4000-8000-000000000001";
  const signedAt = new Date("2026-12-01T15:00:00.000Z");
  const originalPdfSha256 = "c".repeat(64);
  const otpHash = "d".repeat(64);
  const ipHash = "e".repeat(64);
  const userAgentHash = "f".repeat(64);
  const sealedHash = sealedPdfSha256Of({ envelopeId, originalPdfSha256, otpHash, ipHash, userAgentHash, signedAt });
  await tx
    .insert(signEnvelope)
    .values({
      id: envelopeId,
      copropertyId,
      documentSha256: originalPdfSha256,
      status: "completed",
      signatureOrder: "sequential",
      expiresAt: new Date("2030-01-01T00:00:00.000Z"),
      createdBy: DEV_USER_GAMMA,
      sentAt: new Date("2026-12-01T14:00:00.000Z"),
      completedAt: signedAt,
    })
    .onConflictDoNothing();
  await tx
    .insert(signSigner)
    .values({
      copropertyId,
      envelopeId,
      personId: DEV_USER_GAMMA,
      orderIndex: 1,
      status: "signed",
      otpHash,
      otpExpiresAt: new Date("2026-12-01T15:10:00.000Z"),
      otpUsedAt: signedAt,
      signedAt,
      ipHash,
      userAgentHash,
      signatureKind: "typed",
    })
    .onConflictDoNothing();
  await tx
    .insert(signEvidence)
    .values({
      copropertyId,
      envelopeId,
      originalPdfSha256,
      sealedPdfSha256: sealedHash,
      sealedAt: signedAt,
    })
    .onConflictDoNothing();
}

/** Hash helper for the seed, so the demo evidence is internally consistent. */
function sealedPdfSha256Of(input: {
  envelopeId: string;
  originalPdfSha256: string;
  otpHash: string;
  ipHash: string;
  userAgentHash: string;
  signedAt: Date;
}): string {
  return sealedPdfSha256({
    envelopeId: input.envelopeId,
    originalPdfSha256: input.originalPdfSha256,
    signatures: [
      {
        otpHash: input.otpHash,
        ipHash: input.ipHash,
        userAgentHash: input.userAgentHash,
        signedAt: input.signedAt,
      },
    ],
  });
}

/** Dev and test only: clears the signature fixtures of coproperty A (owner connection, RLS scope set). */
export async function resetSignFixtures(): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.management_company_id', ${DEV_MANAGEMENT_COMPANY_ID}, true)`);
    await tx.execute(
      sql`insert into management_companies (id, legal_name) values (${DEV_MANAGEMENT_COMPANY_ID}::uuid, 'GestiaPH dev') on conflict (id) do nothing`,
    );
    for (const co of [DEV_COPROPERTY_A, DEV_COPROPERTY_B]) {
      await tx.execute(sql`select set_config('app.coproperty_id', ${co}, true)`);
      await tx.execute(
        sql`insert into coproperties (id, management_company_id, display_name, country_code)
            values (${co}::uuid, ${DEV_MANAGEMENT_COMPANY_ID}::uuid, ${`Dev ${co.slice(0, 1).toUpperCase()}`}, 'CO')
            on conflict (id) do nothing`,
      );
    }
    for (const co of [DEV_COPROPERTY_A, DEV_COPROPERTY_B]) {
      await enterOwnerTenantScope(tx, co);
      await tx.delete(signEvidence).where(eq(signEvidence.copropertyId, co));
      await tx.delete(signSigner).where(eq(signSigner.copropertyId, co));
      await tx.delete(signEnvelope).where(eq(signEnvelope.copropertyId, co));
    }
  });
}
