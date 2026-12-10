// M26 HTTP layer (docs/specs/modulos/M26-seguros.md §6). Handlers authenticate, check the role matrix for the route before any
// entity is loaded (so a role without the capability gets 403 for any id), parse the input, and map service errors to the
// tenant error catalog. Rules live in rules.ts; persistence and events live in service.ts.
import { requireTenantContext } from "../../tenant/guard.ts";
import { errorResponse } from "../../tenant/errors.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  canReadClaims,
  canReadPolicies,
  canReadRiskMatrix,
  canWriteInsurance,
  CURSOR_DATE_ID,
  canonicalJson,
  decodeCursor,
  issueField,
  parseAssetLinkInput,
  parseCancelInput,
  parseClaimDocumentInput,
  parseClaimStatusInput,
  parsePayeeInput,
  parsePaymentInput,
  parseRiskInput,
  UUID_RE,
} from "./rules.ts";
import {
  attachClaimDocument,
  cancelPolicy,
  changeClaimPayee,
  changeClaimStatus,
  commissionBlocked,
  createPolicy,
  createRiskItem,
  getClaim,
  getPolicy,
  InsuranceError,
  linkPolicyAsset,
  listClaims,
  listPolicies,
  listRiskItems,
  openClaim,
  recordClaimPayment,
  renewPolicy,
  updateRiskItem,
} from "./service.ts";

const IDEMPOTENCY_MIN = 8;
const IDEMPOTENCY_MAX = 128;

type Guard = (roles: readonly string[]) => boolean;

/** Authenticates and applies the route's role cell. Responses are returned as-is; the caller narrows on TenantContext. */
async function authorize(request: Request, allowed: Guard): Promise<TenantContext | Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!allowed(ctx.roles)) return errorResponse("forbiddenRole");
  return ctx;
}

/** H2: every route that moves an amount requires the header; a missing key is 400 before the body is read. */
function idempotencyKey(request: Request): { key: string } | Response {
  const raw = request.headers.get("idempotency-key");
  if (raw === null || raw.trim().length === 0) return errorResponse("insuranceIdempotencyKeyRequired");
  const key = raw.trim();
  if (key.length < IDEMPOTENCY_MIN || key.length > IDEMPOTENCY_MAX) return errorResponse("validationFailed", { field: "Idempotency-Key" });
  return { key };
}

async function readBody(request: Request): Promise<Record<string, unknown> | Response> {
  const body: unknown = await request.json().catch(() => undefined);
  if (!body || typeof body !== "object" || Array.isArray(body)) return errorResponse("validationFailed", { field: "body" });
  return body as Record<string, unknown>;
}

function limitOf(url: URL): number | null {
  const raw = url.searchParams.get("limit");
  const limit = raw === null ? 50 : Number(raw);
  return Number.isInteger(limit) && limit >= 1 && limit <= 100 ? limit : null;
}

/** Maps service errors to the catalog. Unknown errors propagate: the request transaction rolls back and the API answers 500. */
function mapError(err: unknown): Response {
  if (err instanceof InsuranceError) return errorResponse(err.key, err.extra);
  throw err;
}

const READ_POLICY: Guard = canReadPolicies;
const WRITE: Guard = canWriteInsurance;
const READ_CLAIM: Guard = canReadClaims;
const READ_RISK: Guard = canReadRiskMatrix;

// ---- policies ------------------------------------------------------------------------------------------------------------------------------

export async function handleListPolicies(request: Request): Promise<Response> {
  const ctx = await authorize(request, READ_POLICY);
  if (ctx instanceof Response) return ctx;
  const url = new URL(request.url);
  const limit = limitOf(url);
  if (limit === null) return errorResponse("validationFailed", { field: "limit" });
  const cursor = url.searchParams.get("cursor");
  try {
    return Response.json(await listPolicies(ctx, { cursor, limit }));
  } catch (err) {
    return mapError(err);
  }
}

export async function handleCreatePolicy(request: Request): Promise<Response> {
  const ctx = await authorize(request, WRITE);
  if (ctx instanceof Response) return ctx;
  const idem = idempotencyKey(request);
  if (idem instanceof Response) return idem;
  const body = await readBody(request);
  if (body instanceof Response) return body;
  try {
    const { value, replayed } = await createPolicy(ctx, body, idem.key);
    return Response.json({ policy: value }, { status: 201, headers: replayed ? { "idempotent-replayed": "true" } : undefined });
  } catch (err) {
    return mapError(err);
  }
}

export async function handleGetPolicy(request: Request, id: string): Promise<Response> {
  const ctx = await authorize(request, READ_POLICY);
  if (ctx instanceof Response) return ctx;
  if (!UUID_RE.test(id)) return errorResponse("insurancePolicyNotFound");
  try {
    return Response.json({ policy: await getPolicy(ctx, id) });
  } catch (err) {
    return mapError(err);
  }
}

/** Renewal: admin_ph or director request it, and the council approves it by acta (D-3). The body carries the approval id. */
export async function handleRenewPolicy(request: Request, id: string): Promise<Response> {
  const ctx = await authorize(request, WRITE);
  if (ctx instanceof Response) return ctx;
  if (!UUID_RE.test(id)) return errorResponse("insurancePolicyNotFound");
  const idem = idempotencyKey(request);
  if (idem instanceof Response) return idem;
  const body = await readBody(request);
  if (body instanceof Response) return body;
  try {
    const { value, replayed } = await renewPolicy(ctx, id, body, idem.key);
    return Response.json({ policy: value }, { status: 201, headers: replayed ? { "idempotent-replayed": "true" } : undefined });
  } catch (err) {
    return mapError(err);
  }
}

export async function handleCancelPolicy(request: Request, id: string): Promise<Response> {
  const ctx = await authorize(request, WRITE);
  if (ctx instanceof Response) return ctx;
  if (!UUID_RE.test(id)) return errorResponse("insurancePolicyNotFound");
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const parsed = parseCancelInput(body);
  if (!parsed.ok) return errorResponse("validationFailed", issueField(parsed.issue));
  try {
    return Response.json({ policy: await cancelPolicy(ctx, id, parsed.value.councilApprovalId) });
  } catch (err) {
    return mapError(err);
  }
}

export async function handleLinkPolicyAsset(request: Request, id: string): Promise<Response> {
  const ctx = await authorize(request, WRITE);
  if (ctx instanceof Response) return ctx;
  if (!UUID_RE.test(id)) return errorResponse("insurancePolicyNotFound");
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const parsed = parseAssetLinkInput(body);
  if (!parsed.ok) return errorResponse("validationFailed", issueField(parsed.issue));
  try {
    return Response.json({ link: await linkPolicyAsset(ctx, id, parsed.value.assetId) }, { status: 201 });
  } catch (err) {
    return mapError(err);
  }
}

/** RN-7 / D-2: the commission route is closed for every role. The role check runs first, so residents still get 403. */
export async function handleCommission(request: Request, id: string): Promise<Response> {
  const ctx = await authorize(request, WRITE);
  if (ctx instanceof Response) return ctx;
  if (!UUID_RE.test(id)) return errorResponse("insurancePolicyNotFound");
  try {
    commissionBlocked();
    return errorResponse("insuranceCommissionBlocked");
  } catch (err) {
    return mapError(err);
  }
}

// ---- claims ----------------------------------------------------------------------------------------------------------------------------------

export async function handleListClaims(request: Request): Promise<Response> {
  const ctx = await authorize(request, READ_CLAIM);
  if (ctx instanceof Response) return ctx;
  const url = new URL(request.url);
  const limit = limitOf(url);
  if (limit === null) return errorResponse("validationFailed", { field: "limit" });
  const policyId = url.searchParams.get("policy_id");
  if (policyId !== null && !UUID_RE.test(policyId)) return errorResponse("validationFailed", { field: "policy_id" });
  const cursor = url.searchParams.get("cursor");
  if (cursor !== null && decodeCursor(cursor, CURSOR_DATE_ID) === null) {
    return errorResponse("validationFailed", { field: "cursor" });
  }
  try {
    return Response.json(await listClaims(ctx, { policyId, cursor, limit }));
  } catch (err) {
    return mapError(err);
  }
}

export async function handleOpenClaim(request: Request): Promise<Response> {
  const ctx = await authorize(request, WRITE);
  if (ctx instanceof Response) return ctx;
  const idem = idempotencyKey(request);
  if (idem instanceof Response) return idem;
  const body = await readBody(request);
  if (body instanceof Response) return body;
  try {
    const { value, replayed } = await openClaim(ctx, body, idem.key);
    return Response.json({ claim: value }, { status: 201, headers: replayed ? { "idempotent-replayed": "true" } : undefined });
  } catch (err) {
    return mapError(err);
  }
}

export async function handleGetClaim(request: Request, id: string): Promise<Response> {
  const ctx = await authorize(request, READ_CLAIM);
  if (ctx instanceof Response) return ctx;
  if (!UUID_RE.test(id)) return errorResponse("insuranceClaimNotFound");
  try {
    return Response.json({ claim: await getClaim(ctx, id) });
  } catch (err) {
    return mapError(err);
  }
}

export async function handleChangeClaimStatus(request: Request, id: string): Promise<Response> {
  const ctx = await authorize(request, WRITE);
  if (ctx instanceof Response) return ctx;
  if (!UUID_RE.test(id)) return errorResponse("insuranceClaimNotFound");
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const parsed = parseClaimStatusInput(body);
  if (!parsed.ok) return errorResponse("validationFailed", issueField(parsed.issue));
  try {
    return Response.json({ claim: await changeClaimStatus(ctx, id, parsed.value.insurerStatus, parsed.value.insurerClaimNumber) });
  } catch (err) {
    return mapError(err);
  }
}

/** Payee change: a money redirection, so it is a critical action (critical-actions.ts). Locked after the first payment. */
export async function handleChangeClaimPayee(request: Request, id: string): Promise<Response> {
  const ctx = await authorize(request, WRITE);
  if (ctx instanceof Response) return ctx;
  if (!UUID_RE.test(id)) return errorResponse("insuranceClaimNotFound");
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const parsed = parsePayeeInput(body);
  if (!parsed.ok) return errorResponse("validationFailed", issueField(parsed.issue));
  try {
    return Response.json({ claim: await changeClaimPayee(ctx, id, parsed.value.payeeKind, parsed.value.payeeRef) });
  } catch (err) {
    return mapError(err);
  }
}

/** Payout: records money paid by the insurer to the payee. Critical, with a hold (critical-actions.ts). */
export async function handleRecordClaimPayment(request: Request, id: string): Promise<Response> {
  const ctx = await authorize(request, WRITE);
  if (ctx instanceof Response) return ctx;
  if (!UUID_RE.test(id)) return errorResponse("insuranceClaimNotFound");
  const idem = idempotencyKey(request);
  if (idem instanceof Response) return idem;
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const parsed = parsePaymentInput(body);
  if (!parsed.ok) return errorResponse("validationFailed", issueField(parsed.issue));
  try {
    const { value, replayed } = await recordClaimPayment(ctx, id, parsed.value.amountMinor, idem.key, canonicalJson(body));
    return Response.json(value, { status: 201, headers: replayed ? { "idempotent-replayed": "true" } : undefined });
  } catch (err) {
    return mapError(err);
  }
}

export async function handleAttachClaimDocument(request: Request, id: string): Promise<Response> {
  const ctx = await authorize(request, WRITE);
  if (ctx instanceof Response) return ctx;
  if (!UUID_RE.test(id)) return errorResponse("insuranceClaimNotFound");
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const parsed = parseClaimDocumentInput(body);
  if (!parsed.ok) return errorResponse("validationFailed", issueField(parsed.issue));
  try {
    return Response.json({ document: await attachClaimDocument(ctx, id, parsed.value.documentAssetId, parsed.value.kind) }, { status: 201 });
  } catch (err) {
    return mapError(err);
  }
}

// ---- risk matrix -------------------------------------------------------------------------------------------------------------------------------

export async function handleListRiskItems(request: Request): Promise<Response> {
  const ctx = await authorize(request, READ_RISK);
  if (ctx instanceof Response) return ctx;
  const url = new URL(request.url);
  const limit = limitOf(url);
  if (limit === null) return errorResponse("validationFailed", { field: "limit" });
  const cursor = url.searchParams.get("cursor");
  if (cursor !== null && decodeCursor(cursor, CURSOR_DATE_ID) === null) {
    return errorResponse("validationFailed", { field: "cursor" });
  }
  try {
    return Response.json(await listRiskItems(ctx, { cursor, limit }));
  } catch (err) {
    return mapError(err);
  }
}

export async function handleCreateRiskItem(request: Request): Promise<Response> {
  const ctx = await authorize(request, WRITE);
  if (ctx instanceof Response) return ctx;
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const parsed = parseRiskInput(body);
  if (!parsed.ok) return errorResponse("validationFailed", issueField(parsed.issue));
  try {
    return Response.json({ item: await createRiskItem(ctx, parsed.value) }, { status: 201 });
  } catch (err) {
    return mapError(err);
  }
}

export async function handleUpdateRiskItem(request: Request, id: string): Promise<Response> {
  const ctx = await authorize(request, WRITE);
  if (ctx instanceof Response) return ctx;
  if (!UUID_RE.test(id)) return errorResponse("insuranceRiskItemNotFound");
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const parsed = parseRiskInput(body);
  if (!parsed.ok) return errorResponse("validationFailed", issueField(parsed.issue));
  try {
    return Response.json({ item: await updateRiskItem(ctx, id, parsed.value) });
  } catch (err) {
    return mapError(err);
  }
}
