import { z } from "zod";

/** Body of POST /v1/vendor-invitations. */
export const vendorInvitationCreateBodySchema = z.object({
  scope_title: z.string(),
  contact_email: z.string(),
  closes_at: z.string(),
});

/** Response of POST /v1/vendor-invitations. The clear token is returned once, here only. */
export const vendorInvitationIssuedSchema = z.object({
  id: z.string().uuid(),
  scope_title: z.string(),
  closes_at: z.string(),
  expires_at: z.string(),
  token: z.string(),
});

/** Body of POST /v1/vendor-bids/:id/opening (opener A). The role is optional; the user id is never sent. */
export const vendorBidOpeningRequestBodySchema = z.object({
  role: z.enum(["presidente_consejo", "secretario_consejo"]).optional(),
});

/** Body of POST /v1/vendor-bids/:id/opening/countersign (opener B). No fields: the session is the identity. */
export const vendorBidOpeningCountersignBodySchema = z.object({}).strict();

/** Response of POST /v1/vendor-bids/:id/opening: the pending approval. */
export const vendorBidOpeningApprovalSchema = z.object({
  bid_id: z.string().uuid(),
  opener_role: z.enum(["presidente_consejo", "secretario_consejo"]),
  status: z.literal("pending"),
  requested_at: z.string(),
  expires_at: z.string(),
});

/** An opened bid (countersign response and status=opened list items). No coproperty id, no sealed payload reference. */
export const vendorBidOpenedSchema = z.object({
  bid_id: z.string().uuid(),
  amount_minor: z.number().int(),
  currency: z.string(),
  document_ref: z.string(),
  submitted_at: z.string(),
  opened_at: z.string(),
  opened_by_roles: z.array(z.string()),
});

/** A pending opening approval as listed to the consejo (status=pending_opening). No amounts, no requester id. */
export const vendorBidPendingOpeningSchema = z.object({
  bid_id: z.string().uuid(),
  opener_role: z.enum(["presidente_consejo", "secretario_consejo"]),
  requested_at: z.string(),
  expires_at: z.string(),
  requested_by_you: z.boolean(),
});

/** Response of GET /v1/vendor-bids: opened bids, or pending approvals when status=pending_opening. */
export const vendorBidsListSchema = z.object({
  items: z.array(z.union([vendorBidOpenedSchema, vendorBidPendingOpeningSchema])),
});

/** Body of POST /v1/public/vendor-bids/submit (X-Vendor-Token, Idempotency-Key). Whole minor units; validated by the use case. */
export const vendorBidSubmitBodySchema = z.object({
  amount_minor: z.number().int(),
  document_ref: z.string(),
});

/** Response of POST /v1/public/vendor-bids/submit. The sealed payload is never returned. */
export const vendorBidSubmittedSchema = z.object({
  id: z.string().uuid(),
  submitted_at: z.string(),
});

/** Response of GET /v1/public/vendor-bids/lookup (X-Vendor-Token): the scope and the closing date only. */
export const vendorInvitationPublicSchema = z.object({
  scope_title: z.string(),
  closes_at: z.string(),
});

/** Query of GET /v1/public/vendor-bids/lookup: none. Strict, so an unexpected parameter is visible in the spec. */
export const vendorNoQuerySchema = z.object({}).strict();

/** Query of GET /v1/vendor-bids: status selects the opened list (default) or the pending openings. */
export const vendorBidsListQuerySchema = z.object({
  status: z.enum(["opened", "pending_opening"]).optional(),
});
