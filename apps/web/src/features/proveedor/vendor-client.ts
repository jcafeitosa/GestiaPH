import { ApiError } from "@/api/client.ts";
import { devAuthHeaders } from "@/api/dev-session.ts";
import { getActiveCopropertyId } from "@/auth/active-coproperty.ts";

/*
 * Typed client for the M43 vendor endpoints. Shapes follow docs/specs/modulos/M43-portal-proveedor.md.
 * The public GET has no 200 contract yet (the API answers 404, 410 or 501), so VendorBidInvitation
 * is the agreed shape to be confirmed against the API. Fields marked "assumed" are not in the spec.
 */

export type VendorBidInvitation = {
  scope_title: string;
  /** ISO 8601 with offset, e.g. 2026-03-01T17:00:00-05:00. */
  closes_at: string;
};

export type VendorBidInput = {
  /** Integer minor units (COP cents): 1500000 pesos are sent as 150000000. Money is never a decimal (CEO rule). */
  amount_minor: number;
  document_ref: string;
};

export type VendorBidReceipt = {
  id: string;
  /** Confirmation code shown to the vendor, e.g. LIC-2026-014. Assumed field name. */
  reference_code?: string;
  submitted_at: string;
};

export type VendorInvitationInput = {
  scope_title: string;
  contact_email: string;
  closes_at: string;
};

export type VendorInvitationIssued = {
  id: string;
  scope_title: string;
  closes_at: string;
  expires_at: string;
  /** Plain token, returned once on issue. Assumed: the spec only says "sin token en claro en la listagem". */
  token?: string;
};

export type VendorRole = "presidente_consejo" | "secretario_consejo";

/**
 * Step 1 of the opening (D-12): opener A's pending approval. The approval expires 24 h after it is requested. Only the
 * requester's role is named here; the requester is the signed-in person.
 */
export type VendorBidOpeningRequest = {
  bid_id: string;
  opener_role: VendorRole;
  status: "pending";
  requested_at: string;
  expires_at: string;
};

/** A pending approval, as the consejo sees it. The requester's identity is not shown, only whether it is the viewer. */
export type PendingVendorBidOpening = {
  bid_id: string;
  opener_role: VendorRole;
  requested_at: string;
  expires_at: string;
  requested_by_you: boolean;
};

/** Opened bid as shown in the admin table (API: POST /v1/vendor-bids/:id/opening and GET /v1/vendor-bids). */
export type VendorBidOpening = {
  bid_id: string;
  /** Confirmation code for the table. Assumed: the API does not return it yet. */
  reference_code?: string;
  /** Integer minor units, with currency. */
  amount_minor: number | null;
  currency: string | null;
  document_ref: string | null;
  submitted_at: string;
  opened_at: string;
  opened_by_roles: [VendorRole, VendorRole];
};

function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

async function send<T>(
  method: "GET" | "POST",
  path: string,
  options: { body?: unknown; headers?: Record<string, string>; authenticated?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json", ...options.headers };
  if (options.authenticated) {
    // Admin routes need the dev/session headers and the active coproperty, like api/client.ts does.
    const copropertyId = getActiveCopropertyId();
    Object.assign(headers, devAuthHeaders(), copropertyId ? { "X-Coproperty-Id": copropertyId } : {});
  }
  if (options.body !== undefined) headers["content-type"] = "application/json";

  const res = await fetch(path, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  if (!res.ok) {
    const details = await res.json().catch(() => undefined);
    const code =
      details && typeof details === "object" && "error" in details && typeof details.error === "string"
        ? details.error
        : undefined;
    throw new ApiError(res.status, code, details);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Header that carries the single-use invitation token on the public routes (never the path, B3). */
export const VENDOR_TOKEN_HEADER = "X-Vendor-Token";

/** GET /v1/public/vendor-bids/lookup, token in X-Vendor-Token. Public: no session. */
export function fetchVendorBidInvitation(token: string): Promise<VendorBidInvitation> {
  return send<VendorBidInvitation>("GET", "/v1/public/vendor-bids/lookup", {
    headers: { [VENDOR_TOKEN_HEADER]: token },
  });
}

/**
 * POST /v1/public/vendor-bids/submit, token in X-Vendor-Token. Public: no session.
 * `idempotencyKey` must be reused on retries of the same submission so the bid is never duplicated.
 */
export function submitVendorBid(
  token: string,
  input: VendorBidInput,
  idempotencyKey: string,
): Promise<VendorBidReceipt> {
  return send<VendorBidReceipt>("POST", "/v1/public/vendor-bids/submit", {
    body: input,
    headers: { "Idempotency-Key": idempotencyKey, [VENDOR_TOKEN_HEADER]: token },
  });
}

/** POST /v1/vendor-invitations. Admin role (admin_ph). */
export function createVendorInvitation(input: VendorInvitationInput): Promise<VendorInvitationIssued> {
  return send<VendorInvitationIssued>("POST", "/v1/vendor-invitations", { body: input, authenticated: true });
}

/**
 * Step 1 (opener A): POST /v1/vendor-bids/:id/opening. Records a pending approval with A's id and role from the session.
 * `role` is optional when the session holds one consejo role. `idempotencyKey` is stored with the approval: a retry with the
 * same key returns the same approval.
 */
export function requestVendorBidOpening(
  bidId: string,
  role: VendorRole | undefined,
  idempotencyKey: string = newIdempotencyKey(),
): Promise<VendorBidOpeningRequest> {
  return send<VendorBidOpeningRequest>("POST", `/v1/vendor-bids/${encodeURIComponent(bidId)}/opening`, {
    body: role === undefined ? {} : { role },
    headers: { "Idempotency-Key": idempotencyKey },
    authenticated: true,
  });
}

/**
 * Step 2 (opener B, in his own session): POST /v1/vendor-bids/:id/opening/countersign. Completes the opening. No body: the
 * second person is the signed-in one, and the first comes from the pending approval.
 */
export function countersignVendorBidOpening(bidId: string): Promise<VendorBidOpening> {
  return send<VendorBidOpening>("POST", `/v1/vendor-bids/${encodeURIComponent(bidId)}/opening/countersign`, {
    authenticated: true,
  });
}

/** GET /v1/vendor-bids?status=pending_opening. Pending approvals of unopened bids, for the consejo roles. */
export async function fetchPendingVendorBidOpenings(): Promise<PendingVendorBidOpening[]> {
  const body = await send<{ items: PendingVendorBidOpening[] }>("GET", "/v1/vendor-bids?status=pending_opening", {
    authenticated: true,
  });
  return body.items;
}

/**
 * GET /v1/vendor-bids?status=opened. The registered openings of the coproperty, for the viewer roles (admin_ph, consejo,
 * accountant/revisor_fiscal). Server state: it must be read on mount, not only after an opening in this session.
 */
export async function fetchOpenedVendorBids(): Promise<VendorBidOpening[]> {
  const body = await send<{ items: VendorBidOpening[] }>("GET", "/v1/vendor-bids?status=opened", {
    authenticated: true,
  });
  return body.items;
}

/** Fresh key for one logical submission. Create it once per form mount and reuse it on retries. */
export function createIdempotencyKey(): string {
  return newIdempotencyKey();
}
