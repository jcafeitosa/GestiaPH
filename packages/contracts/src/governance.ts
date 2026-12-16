import { z } from "zod";

/** RN-1 modes of an approval flow (M36 §5). */
export const APPROVAL_MODES = [
  "SINGLE",
  "DUAL",
  "TRIPLE",
  "BOARD_ALL",
  "BOARD_MAJORITY",
  "BOARD_QUORUM",
] as const;
export const approvalModeSchema = z.enum(APPROVAL_MODES);

/** RN-3 signer order. `order` is the wire name; the column is `signature_order` (SQL keyword). */
export const SIGNATURE_ORDERS = ["sequential", "parallel", "hybrid"] as const;
export const signatureOrderSchema = z.enum(SIGNATURE_ORDERS);

export const VOTE_CHOICES = ["approve", "reject", "abstain"] as const;
export const voteChoiceSchema = z.enum(VOTE_CHOICES);

export const approvalRecordSchema = z.object({
  id: z.string(),
  copropertyId: z.string().uuid(),
  title: z.string(),
  amountMinor: z.number().nullable(),
  quorum: z.enum(["double", "triple", "plenary"]),
  votes_required: z.number().int().positive(),
  votes_cast: z.number().int().nonnegative(),
  status: z.enum(["pending", "approved", "rejected"]),
  module_ref: z.enum(["M36", "M32", "M10", "M53"]),
  mode: approvalModeSchema,
  order: signatureOrderSchema,
  subject_type: z.string().nullable(),
  subject_id: z.string().nullable(),
});

export const approvalsListSchema = z.object({
  items: z.array(approvalRecordSchema),
  next_cursor: z.string().nullable().optional(),
  can_vote: z.boolean().optional(),
});

/**
 * GET /v1/governance/approvals query (RF-174 #446): the approvals anchored to one object.
 * subject_type and subject_id come as a pair (the handler answers 422 invalid_subject otherwise).
 */
export const approvalListQuerySchema = z
  .object({
    subject_type: z.string().regex(/^[a-z][a-z_]*$/).optional(),
    subject_id: z.string().min(1).optional(),
    limit: z.string().regex(/^(?:[1-9]\d?|100)$/).optional(),
    cursor: z.string().min(1).optional(),
  })
  .refine((v) => (v.subject_type === undefined) === (v.subject_id === undefined), {
    path: ["subject_id"],
    message: "subject_type and subject_id are set together",
  });

export const rendicionStatusSchema = z.object({
  open_period: z.string().nullable(),
  status: z.string().nullable(),
  prestacion_administradora_required: z.boolean(),
});

/**
 * POST /v1/governance/approvals body. `mode`/`order` stay plain strings on purpose: the domain answers
 * 422 invalid_mode / invalid_order, which is the documented contract. The id is optional; the API
 * generates `appr-<uuid>` when it is absent. subject_type and subject_id are set together.
 */
export const approvalCreateRequestSchema = z
  .object({
    id: z.string().min(1).max(128).optional(),
    title: z.string().min(1).max(200),
    amount_minor: z.number().int().nonnegative().nullable().optional(),
    quorum: z.enum(["double", "triple", "plenary"]).optional(),
    votes_required: z.number().int().positive().optional(),
    module_ref: z.enum(["M36", "M32", "M10", "M53"]).optional(),
    mode: z.string().min(1).optional(),
    order: z.string().min(1).optional(),
    subject_type: z.string().min(1).optional(),
    subject_id: z.string().min(1).optional(),
  })
  .refine((v) => (v.subject_type === undefined) === (v.subject_id === undefined), {
    path: ["subject_id"],
    message: "subject_type and subject_id are set together",
  });

/** POST /v1/governance/approvals/:id/vote body. No body means approve (legacy contract). */
export const approvalVoteRequestSchema = z.object({
  vote: voteChoiceSchema.optional(),
});

/**
 * POST /v1/governance/approval-requests body (RN-8). owner/subject are plain strings so the domain
 * keeps answering its documented 422 owner_required / invalid_subject.
 */
export const approvalRequestCreateRequestSchema = z.object({
  id: z.string().min(1).max(128).optional(),
  owner_person_id: z.string().optional(),
  subject_type: z.string().optional(),
  subject_id: z.string().optional(),
  mode: z.string().min(1).optional(),
  order: z.string().min(1).optional(),
  reason: z.string().max(1000).optional(),
  due_at: z.string().datetime({ offset: true }).optional(),
});

/** POST /v1/governance/approvals/:id/vote takes no body. The response is the approval after the vote is counted. */
export const approvalVoteResponseSchema = z.object({
  approval: approvalRecordSchema,
});

export const approvalCreateResponseSchema = z.object({
  approval: approvalRecordSchema,
});

/** Response for POST /v1/governance/approval-requests: 201 { approval_request_id: string } */
export const approvalRequestCreateResponseSchema = z.object({
  approval_request_id: z.string().min(1),
});

// ---- M36 signature envelopes (RN-3, RN-5, RN-6, RN-11) ---------------------

/** Spec §5 `sign_envelope.status`; `partially_signed` and `voided` are part of the core (domain.ts). */
export const SIGN_ENVELOPE_STATUSES = [
  "draft",
  "sent",
  "partially_signed",
  "completed",
  "declined",
  "expired",
  "voided",
] as const;
export const signEnvelopeStatusSchema = z.enum(SIGN_ENVELOPE_STATUSES);

/** Capture kinds accepted for a signature (spec §5 `sign_signature.signature_kind`). */
export const SIGNATURE_KINDS = ["drawn", "typed", "image"] as const;
export const signatureKindSchema = z.enum(SIGNATURE_KINDS);

/** One signer of the envelope: unique person per envelope (RN-2) and the step index (RN-3). */
export const signerInputSchema = z.object({
  person_id: z.string().min(1).max(128),
  order_index: z.number().int().positive(),
});

/**
 * POST /v1/sign/envelopes body. `order` stays a plain string so the domain answers its documented
 * 422 invalid_order. `document_sha256` is the hash of the document being signed (never the bytes);
 * it feeds the evidence package (RN-11).
 */
export const signEnvelopeCreateRequestSchema = z.object({
  document_id: z.string().uuid().optional(),
  approval_id: z.string().min(1).max(128).optional(),
  document_sha256: z.string().regex(/^[0-9a-f]{64}$/),
  order: z.string().min(1).optional(),
  expires_at: z.string().datetime({ offset: true }),
  signers: z.array(signerInputSchema).min(1).max(50),
});

export const signerStatusSchema = z.enum(["pending", "signed", "declined"]);

/** A signer as returned by the API. No OTP fields: the code and its hash never leave the server. */
export const signEnvelopeSignerSchema = z.object({
  person_id: z.string(),
  order_index: z.number().int(),
  status: signerStatusSchema,
  signed_at: z.string().nullable(),
});

export const signEnvelopeSchema = z.object({
  id: z.string().uuid(),
  status: signEnvelopeStatusSchema,
  order: signatureOrderSchema,
  document_id: z.string().uuid().nullable(),
  approval_id: z.string().nullable(),
  expires_at: z.string(),
  created_by: z.string(),
  signers: z.array(signEnvelopeSignerSchema),
});

export const signEnvelopeResponseSchema = z.object({ envelope: signEnvelopeSchema });
export const signEnvelopeCreateResponseSchema = signEnvelopeResponseSchema;

/** POST /v1/sign/envelopes/:id/otp: only the expiry. The code goes to the signer by the delivery channel, never here. */
export const signOtpIssueResponseSchema = z.object({ otp_expires_at: z.string() });

/** POST /v1/sign/envelopes/:id/sign body: the OTP the signer received and the captured signature. */
export const signEnvelopeSignRequestSchema = z.object({
  otp: z.string().min(4).max(12),
  signature: z.object({
    kind: signatureKindSchema,
    ref: z.string().max(500).optional(),
  }),
});

export const signEnvelopeSignResponseSchema = signEnvelopeResponseSchema;

/** POST /v1/sign/envelopes/:id/decline body. */
export const signEnvelopeDeclineRequestSchema = z.object({ reason: z.string().min(1).max(1000) });
export const signEnvelopeDeclineResponseSchema = signEnvelopeResponseSchema;

/** GET /v1/sign/envelopes/:id/evidence-package (RN-11): hashes only, never the OTP in clear. */
export const evidenceSignatureSchema = z.object({
  ip_hash: z.string().regex(/^[0-9a-f]{64}$/),
  user_agent_hash: z.string().regex(/^[0-9a-f]{64}$/),
  signed_at: z.string(),
  otp_hash: z.string().regex(/^[0-9a-f]{64}$/),
});

export const evidencePackageSchema = z.object({
  original_pdf_sha256: z.string().regex(/^[0-9a-f]{64}$/),
  sealed_pdf_sha256: z.string().regex(/^[0-9a-f]{64}$/),
  signatures: z.array(evidenceSignatureSchema),
});

export const evidencePackageResponseSchema = z.object({ evidence_package: evidencePackageSchema });
