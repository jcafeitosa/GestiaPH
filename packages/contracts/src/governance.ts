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
  module_ref: z.enum(["M36", "M32", "M10"]),
  mode: approvalModeSchema,
  order: signatureOrderSchema,
  subject_type: z.string().nullable(),
  subject_id: z.string().nullable(),
});

export const approvalsListSchema = z.object({
  items: z.array(approvalRecordSchema),
  can_vote: z.boolean().optional(),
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
    module_ref: z.enum(["M36", "M32", "M10"]).optional(),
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
