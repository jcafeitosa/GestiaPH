// M36 signature envelope over HTTP (#540, #541, #542). Entry point is /v1/sign/envelopes: create, send,
// request the OTP, sign, decline and read the sealed evidence package. Authority: spec M36 §3, §6.
// The API never returns the OTP: it goes to the delivery port (otp-delivery.ts).
import { createHash } from "node:crypto";
import {
  signEnvelopeCreateRequestSchema,
  signEnvelopeDeclineRequestSchema,
  signEnvelopeSignRequestSchema,
} from "@gestiaph/contracts/governance";
import { Role } from "../../auth/roles.ts";
import { clientIp } from "../../tenant/audit.ts";
import { isUuidV4 } from "../../tenant/auth-dev.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import { DomainError } from "../approvals-signature/domain.ts";
import { currentSignatureOtpDelivery } from "./otp-delivery.ts";
import {
  createSignEnvelope,
  declineSignEnvelope,
  getSignEvidencePackage,
  issueSignerOtp,
  type SignEnvelopeRecord,
  sendSignEnvelope,
  SignEnvelopeNotFoundError,
  signEnvelopeAsSigner,
  SignForbiddenError,
} from "./store.ts";

/** Creates and sends envelopes: the council shell drafts, admin_ph creates without signing (spec §3). */
export const SIGN_MANAGE_ROLES: readonly string[] = [
  Role.PRESIDENTE_CONSEJO,
  Role.CONSEJERO,
  Role.TESORERO_CONSEJO,
  Role.SECRETARIO_CONSEJO,
  Role.ADMIN_PH,
];

/** Signs as consejo: president, consejero and treasurer vote; the secretario signs actas but not as consejero. */
export const SIGN_SIGNER_ROLES: readonly string[] = [
  Role.PRESIDENTE_CONSEJO,
  Role.CONSEJERO,
  Role.TESORERO_CONSEJO,
  Role.SECRETARIO_CONSEJO,
];

/** Reads the envelope and its evidence: council shell, fiscal reviewer and the administrator (spec §3). */
export const SIGN_READ_ROLES: readonly string[] = [
  Role.PRESIDENTE_CONSEJO,
  Role.CONSEJERO,
  Role.TESORERO_CONSEJO,
  Role.SECRETARIO_CONSEJO,
  Role.REVISOR_FISCAL,
  Role.ADMIN_PH,
];

/** HTTP status of each domain code (M36 §6 when it defines it; the rest follows the 409/422 split). */
const DOMAIN_STATUS: Readonly<Record<string, number>> = {
  otp_invalid: 401,
  otp_expired: 410,
  otp_attempts_exceeded: 429,
  already_signed: 409,
  signer_turn_not_open: 409,
  envelope_closed: 409,
  envelope_expired: 409,
  envelope_not_draft: 409,
  signature_not_completed: 409,
  evidence_not_sealed: 409,
  signer_not_found: 403,
  invalid_order: 422,
  invalid_signer_order: 422,
  duplicate_signer: 422,
  no_signers: 422,
  expiry_not_in_future: 422,
  document_locked: 409,
  invalid_hash: 422,
};

function domainResponse(err: DomainError): Response {
  const status = DOMAIN_STATUS[err.code] ?? 422;
  return Response.json({ error: err.code, message: err.message }, { status });
}

function notFoundResponse(): Response {
  return Response.json(
    { error: "sign_envelope_not_found", message: "No encontramos el sobre de firma en esta copropiedad." },
    { status: 404 },
  );
}

function forbiddenResponse(): Response {
  return errorResponse("forbiddenRole");
}

function toWire(record: SignEnvelopeRecord) {
  return {
    id: record.id,
    status: record.status,
    order: record.order,
    document_id: record.documentId,
    approval_id: record.approvalId,
    expires_at: record.expiresAt.toISOString(),
    created_by: record.createdBy,
    signers: record.signers.map((s) => ({
      person_id: s.personId,
      order_index: s.orderIndex,
      status: s.status,
      signed_at: s.signedAt?.toISOString() ?? null,
    })),
  };
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const text = await request.text();
    if (!text.trim()) return {};
    const parsed = JSON.parse(text) as unknown;
    return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function validationResponse(issues: readonly { path: PropertyKey[]; message: string }[]): Response {
  const first = issues[0];
  return Response.json(
    { error: "validation_failed", message: first?.message ?? "Revisa los datos enviados." },
    { status: 422 },
  );
}

function hasAnyRole(roles: readonly string[], allowed: readonly string[]): boolean {
  return roles.some((r) => allowed.includes(r));
}

/** POST /v1/sign/envelopes — creates the draft envelope with its ordered signers. */
export async function handleCreateSignEnvelope(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const ctx = ctxOrErr;
  if (!hasAnyRole(ctx.roles, SIGN_MANAGE_ROLES)) return forbiddenResponse();

  const parsed = signEnvelopeCreateRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return validationResponse(parsed.error.issues);
  const body = parsed.data;
  try {
    const envelope = await createSignEnvelope(ctx, {
      documentId: body.document_id ?? null,
      approvalId: body.approval_id ?? null,
      documentSha256: body.document_sha256,
      order: body.order,
      expiresAt: new Date(body.expires_at),
      signers: body.signers.map((s) => ({ personId: s.person_id, orderIndex: s.order_index })),
    });
    return Response.json({ envelope: toWire(envelope) }, { status: 201 });
  } catch (err) {
    if (err instanceof DomainError) return domainResponse(err);
    throw err;
  }
}

/** POST /v1/sign/envelopes/:id/send — draft to sent. Only the creator. */
export async function handleSendSignEnvelope(request: Request, envelopeId: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const ctx = ctxOrErr;
  if (!hasAnyRole(ctx.roles, SIGN_MANAGE_ROLES)) return forbiddenResponse();
  if (!isUuidV4(envelopeId)) return notFoundResponse();

  try {
    const envelope = await sendSignEnvelope(ctx, envelopeId);
    return Response.json({ envelope: toWire(envelope) });
  } catch (err) {
    if (err instanceof SignEnvelopeNotFoundError) return notFoundResponse();
    if (err instanceof SignForbiddenError) return forbiddenResponse();
    if (err instanceof DomainError) return domainResponse(err);
    throw err;
  }
}

/** POST /v1/sign/envelopes/:id/otp — issues the caller's OTP (hash stored, code delivered, never returned). */
export async function handleIssueSignerOtp(request: Request, envelopeId: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const ctx = ctxOrErr;
  if (ctx.principalKind === "agent" || !hasAnyRole(ctx.roles, SIGN_SIGNER_ROLES)) return forbiddenResponse();
  if (!isUuidV4(envelopeId)) return notFoundResponse();

  try {
    const issued = await issueSignerOtp(ctx, envelopeId);
    // The plain code leaves the process through the delivery port only (stub until D-5 is decided).
    await currentSignatureOtpDelivery().send({
      coproperty: ctx.copropertyId,
      envelopeId,
      signerId: issued.signerId,
      code: issued.code,
      expiresAt: issued.otpExpiresAt,
    });
    return Response.json({ otp_expires_at: issued.otpExpiresAt.toISOString() }, { status: 201 });
  } catch (err) {
    if (err instanceof SignEnvelopeNotFoundError) return notFoundResponse();
    if (err instanceof DomainError) return domainResponse(err);
    throw err;
  }
}

/** POST /v1/sign/envelopes/:id/sign — OTP check + turn check + signature, sealing the evidence at the end. */
export async function handleSignEnvelope(request: Request, envelopeId: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const ctx = ctxOrErr;
  if (ctx.principalKind === "agent" || !hasAnyRole(ctx.roles, SIGN_SIGNER_ROLES)) return forbiddenResponse();
  if (!isUuidV4(envelopeId)) return notFoundResponse();

  const parsed = signEnvelopeSignRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return validationResponse(parsed.error.issues);

  // Evidence needs the IP and user agent, stored only as hashes (RN-11). The proxy sets X-Real-IP in production.
  const ip = clientIp(request);
  const userAgent = request.headers.get("user-agent")?.trim() ?? "";
  if (!ip || !userAgent) {
    return Response.json(
      { error: "invalid_signature_context", message: "La firma requiere IP y agente de usuario del cliente." },
      { status: 422 },
    );
  }
  const ipHash = createHash("sha256").update(ip).digest("hex");
  const userAgentHash = createHash("sha256").update(userAgent).digest("hex");

  try {
    const result = await signEnvelopeAsSigner(ctx, envelopeId, {
      otp: parsed.data.otp,
      signatureKind: parsed.data.signature.kind,
      signatureRef: parsed.data.signature.ref ?? null,
      ipHash,
      userAgentHash,
    });
    if (!result.ok) {
      const status = DOMAIN_STATUS[result.code] ?? 422;
      return Response.json({ error: result.code, message: result.message }, { status });
    }
    return Response.json({ envelope: toWire(result.envelope) });
  } catch (err) {
    if (err instanceof SignEnvelopeNotFoundError) return notFoundResponse();
    if (err instanceof DomainError) return domainResponse(err);
    throw err;
  }
}

/** POST /v1/sign/envelopes/:id/decline — the signer refuses; the envelope ends as declined. */
export async function handleDeclineSignEnvelope(request: Request, envelopeId: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const ctx = ctxOrErr;
  if (ctx.principalKind === "agent" || !hasAnyRole(ctx.roles, SIGN_SIGNER_ROLES)) return forbiddenResponse();
  if (!isUuidV4(envelopeId)) return notFoundResponse();

  const parsed = signEnvelopeDeclineRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return validationResponse(parsed.error.issues);

  try {
    const envelope = await declineSignEnvelope(ctx, envelopeId, parsed.data.reason);
    return Response.json({ envelope: toWire(envelope) });
  } catch (err) {
    if (err instanceof SignEnvelopeNotFoundError) return notFoundResponse();
    if (err instanceof DomainError) return domainResponse(err);
    throw err;
  }
}

/** GET /v1/sign/envelopes/:id/evidence-package — hashes only, never the OTP in clear (RN-11, T-7). */
export async function handleGetSignEvidencePackage(request: Request, envelopeId: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const ctx = ctxOrErr;
  if (!hasAnyRole(ctx.roles, SIGN_READ_ROLES)) return forbiddenResponse();
  if (!isUuidV4(envelopeId)) return notFoundResponse();

  try {
    const pkg = await getSignEvidencePackage(ctx, envelopeId);
    return Response.json({
      evidence_package: {
        original_pdf_sha256: pkg.originalPdfSha256,
        sealed_pdf_sha256: pkg.sealedPdfSha256,
        signatures: pkg.signatures.map((s) => ({
          ip_hash: s.ipHash,
          user_agent_hash: s.userAgentHash,
          signed_at: s.signedAt.toISOString(),
          otp_hash: s.otpHash,
        })),
      },
    });
  } catch (err) {
    if (err instanceof SignEnvelopeNotFoundError) return notFoundResponse();
    if (err instanceof DomainError) return domainResponse(err);
    throw err;
  }
}
