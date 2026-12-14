import { z } from "zod";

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
  mode: z.enum(["SINGLE", "DUAL", "TRIPLE", "BOARD_ALL", "BOARD_MAJORITY", "BOARD_QUORUM"]).nullable(),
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
