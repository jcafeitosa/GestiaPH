// M24 HTTP handlers (slice 1): vendors and contracts under /v1/coproperties/:coproperty_id.
// The tenant comes from the session and X-Coproperty-Id (tenant/guard.ts). The path coproperty_id must match it.
// Role gates and body validation run before any repository call, so the 403 and 400/422 matrix needs no database.
import {
  contractCreateBodySchema,
  contractCreateResponseSchema,
  contractListResponseSchema,
  vendorCreateBodySchema,
  vendorCreateResponseSchema,
  vendorListQuerySchema,
  vendorListResponseSchema,
  vendorPatchBodySchema,
  vendorUnblockBodySchema,
} from "@gestiaph/contracts/proveedores";
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { DrizzleProveedoresRepository } from "./drizzle-repository.ts";
import type { ContractRecord, ProveedoresRepository, TenantScope, VendorRecord } from "./repository.ts";
import {
  CONTRACT_WRITE_ROLES,
  READ_ROLES,
  VENDOR_UNBLOCK_ROLES,
  VENDOR_WRITE_ROLES,
  createContract,
  createVendor,
  getVendor,
  listContracts,
  listVendors,
  patchVendor,
  unblockVendor,
  type ProveedoresCode,
  type Result,
} from "./use-cases.ts";

const MESSAGES: Record<string, { status: number; message: string }> = {
  invalid_body: { status: 400, message: "Cuerpo de la solicitud inválido." },
  invalid_query: { status: 400, message: "Parámetros de consulta no válidos." },
  invalid_coproperty_id: { status: 400, message: "El identificador de la copropiedad no es válido." },
  invalid_vendor_id: { status: 404, message: "El proveedor no existe en esta copropiedad." },
  idempotency_key_required: {
    status: 400,
    message: "El encabezado Idempotency-Key es obligatorio (8 a 128 caracteres).",
  },
  invalid_input: { status: 422, message: "Los datos enviados no son válidos." },
  tax_id_immutable: { status: 422, message: "La identificación fiscal del proveedor no se puede cambiar." },
  tax_id_type_not_allowed: {
    status: 422,
    message: "El tipo de identificación no corresponde al país de la copropiedad.",
  },
  country_pack_not_found: {
    status: 422,
    message: "La copropiedad no tiene un paquete de país configurado.",
  },
  status_reason_required: { status: 422, message: "Suspender o bloquear un proveedor exige un motivo." },
  coproperty_not_found: { status: 404, message: "La copropiedad no existe o no es visible." },
  vendor_not_found: { status: 404, message: "El proveedor no existe en esta copropiedad." },
  tax_identity_taken: {
    status: 409,
    message: "Ya existe un proveedor con esa identificación en esta copropiedad.",
  },
  invalid_status_transition: { status: 409, message: "Ese cambio de estado no está permitido." },
  forbidden_role: { status: 403, message: "Tu rol no puede realizar esta acción." },
  reason_required: { status: 422, message: "Desbloquear un proveedor exige un motivo." },
  idempotency_key_reused: {
    status: 409,
    message: "Esa Idempotency-Key ya se usó con otra solicitud.",
  },
};

/** Error response with a stable snake_case code and an es-CO message (user-facing copy). */
export function failure(code: string): Response {
  const entry = MESSAGES[code] ?? { status: 400, message: "Solicitud no válida." };
  return Response.json({ error: code, message: entry.message }, { status: entry.status });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: string): boolean {
  return UUID.test(value);
}

async function readJson(request: Request): Promise<unknown | Response> {
  try {
    return await request.json();
  } catch {
    return failure("invalid_body");
  }
}

/** Idempotency-Key: 8 to 128 characters, printable ASCII without spaces. */
function idempotencyKeyOf(request: Request): string | null {
  const raw = request.headers.get("idempotency-key");
  if (raw === null) return null;
  const key = raw.trim();
  return /^[\x21-\x7e]{8,128}$/.test(key) ? key : null;
}

type Entered = { ctx: TenantContext; scope: TenantScope } | { response: Response };

/**
 * Shared preamble: tenant context, role gate, path coproperty shape and match. Runs before any query.
 * A path id that is not a uuid answers 404, the same as an unknown one (no difference visible to the caller).
 */
async function enter(
  request: Request,
  copropertyIdParam: string,
  roles: readonly string[],
): Promise<Entered> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return { response: ctx };
  // The role gate comes before the path check, as on every tenant route: a role outside the matrix is 403 forbidden_role
  // whatever the path says. Neither answer reveals data.
  if (!ctx.roles.some((role) => roles.includes(role))) return { response: errorResponse("forbiddenRole") };
  if (!isUuid(copropertyIdParam)) return { response: failure("invalid_coproperty_id") };
  if (ctx.copropertyId !== copropertyIdParam) return { response: errorResponse("forbiddenCoproperty") };
  return {
    ctx,
    scope: { userId: ctx.userId, copropertyId: ctx.copropertyId, managementCompanyId: ctx.managementCompanyId },
  };
}

/** Maps a use-case failure to its HTTP response. */
function fromResult(result: { ok: false; code: ProveedoresCode }): Response {
  return failure(result.code);
}

/** Money leaves the API as a JSON number of minor units; the repository already holds it as bigint. */
function vendorJson(v: VendorRecord) {
  return {
    id: v.id,
    coproperty_id: v.copropertyId,
    country_code: v.countryCode,
    tax_id_type: v.taxIdType,
    tax_id: v.taxId,
    name: v.name,
    category: v.category,
    contact_name: v.contactName,
    contact_email: v.contactEmail,
    contact_phone: v.contactPhone,
    status: v.status,
    status_reason: v.statusReason,
    created_at: v.createdAt,
    updated_at: v.updatedAt,
  };
}

function contractJson(c: ContractRecord) {
  return {
    id: c.id,
    coproperty_id: c.copropertyId,
    country_code: c.countryCode,
    vendor_id: c.vendorId,
    starts_on: c.startsOn,
    ends_on: c.endsOn,
    sla_text: c.slaText,
    amount_minor: Number(c.amountMinor),
    currency: c.currency,
    document_ref: c.documentRef,
    status: c.status,
    created_at: c.createdAt,
  };
}

const defaultRepo = (): ProveedoresRepository => new DrizzleProveedoresRepository();

/** POST /v1/coproperties/:coproperty_id/vendors. admin_ph only. Replay with the same Idempotency-Key answers 200. */
export async function handleCreateVendor(
  request: Request,
  copropertyId: string,
  repo: ProveedoresRepository = defaultRepo(),
): Promise<Response> {
  const entered = await enter(request, copropertyId, VENDOR_WRITE_ROLES);
  if ("response" in entered) return entered.response;
  const key = idempotencyKeyOf(request);
  if (key === null) return failure("idempotency_key_required");
  const body = await readJson(request);
  if (body instanceof Response) return body;
  const parsed = vendorCreateBodySchema.safeParse(body);
  if (!parsed.success) return failure("invalid_input");

  const result = await createVendor(repo, entered.scope, {
    idempotencyKey: key,
    taxIdType: parsed.data.tax_id_type,
    taxId: parsed.data.tax_id,
    name: parsed.data.name,
    category: parsed.data.category,
    contactName: parsed.data.contact_name ?? null,
    contactEmail: parsed.data.contact_email ?? null,
    contactPhone: parsed.data.contact_phone ?? null,
  });
  if (!result.ok) return fromResult(result);
  const payload = vendorCreateResponseSchema.parse({ vendor: vendorJson(result.value.vendor) });
  return Response.json(payload, { status: result.value.created ? 201 : 200 });
}

/** GET /v1/coproperties/:coproperty_id/vendors. Read roles per spec §3; filters status and category; limit 1-100. */
export async function handleListVendors(
  request: Request,
  copropertyId: string,
  repo: ProveedoresRepository = defaultRepo(),
): Promise<Response> {
  const entered = await enter(request, copropertyId, READ_ROLES);
  if ("response" in entered) return entered.response;
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const query = vendorListQuerySchema.safeParse(params);
  if (!query.success) return failure("invalid_query");
  const vendors = await listVendors(repo, entered.scope, {
    status: query.data.status,
    category: query.data.category,
    limit: query.data.limit ?? 50,
  });
  return Response.json(vendorListResponseSchema.parse({ items: vendors.map(vendorJson) }));
}

/** GET /v1/coproperties/:coproperty_id/vendors/:vendor_id. */
export async function handleGetVendor(
  request: Request,
  copropertyId: string,
  vendorId: string,
  repo: ProveedoresRepository = defaultRepo(),
): Promise<Response> {
  const entered = await enter(request, copropertyId, READ_ROLES);
  if ("response" in entered) return entered.response;
  if (!isUuid(vendorId)) return failure("vendor_not_found");
  const result = await getVendor(repo, entered.scope, vendorId);
  if (!result.ok) return fromResult(result);
  return Response.json(vendorCreateResponseSchema.parse({ vendor: vendorJson(result.value) }));
}

/**
 * PATCH /v1/coproperties/:coproperty_id/vendors/:vendor_id. admin_ph only. A status change to suspended or blocked
 * needs status_reason (RN-9) and writes a vendor.status.changed.v1 event in the same transaction.
 */
export async function handlePatchVendor(
  request: Request,
  copropertyId: string,
  vendorId: string,
  repo: ProveedoresRepository = defaultRepo(),
): Promise<Response> {
  const entered = await enter(request, copropertyId, VENDOR_WRITE_ROLES);
  if ("response" in entered) return entered.response;
  if (!isUuid(vendorId)) return failure("vendor_not_found");
  const body = await readJson(request);
  if (body instanceof Response) return body;
  if (typeof body === "object" && body !== null && ("tax_id" in body || "tax_id_type" in body)) {
    return failure("tax_id_immutable");
  }
  const parsed = vendorPatchBodySchema.safeParse(body);
  if (!parsed.success) return failure("invalid_input");
  const data = parsed.data;

  const result = await patchVendor(repo, entered.scope, vendorId, {
    name: data.name,
    category: data.category,
    contactName: data.contact_name,
    contactEmail: data.contact_email,
    contactPhone: data.contact_phone,
    status: data.status,
    statusReason: data.status_reason,
  });
  if (!result.ok) return fromResult(result);
  return Response.json(vendorCreateResponseSchema.parse({ vendor: vendorJson(result.value) }));
}

/**
 * POST /v1/coproperties/:coproperty_id/vendors/:vendor_id/unblock. admin_ph only; body { reason } is mandatory.
 * Only blocked -> active is allowed (CEO 2026-12-11). Idempotency-Key required; a replay answers 200 without a second event.
 * M53 anti-fraud review of unblocks is not built yet.
 */
export async function handleUnblockVendor(
  request: Request,
  copropertyId: string,
  vendorId: string,
  repo: ProveedoresRepository = defaultRepo(),
): Promise<Response> {
  const entered = await enter(request, copropertyId, VENDOR_UNBLOCK_ROLES);
  if ("response" in entered) return entered.response;
  const key = idempotencyKeyOf(request);
  if (key === null) return failure("idempotency_key_required");
  if (!isUuid(vendorId)) return failure("vendor_not_found");
  const body = await readJson(request);
  if (body instanceof Response) return body;
  const parsed = vendorUnblockBodySchema.safeParse(body);
  if (isMissingOrEmptyReason(body)) return failure("reason_required");
  if (!parsed.success) return failure("invalid_input");

  const result = await unblockVendor(repo, entered.scope, vendorId, {
    idempotencyKey: key,
    actorRoles: entered.ctx.roles,
    reason: parsed.data.reason,
  });
  if (!result.ok) return fromResult(result);
  return Response.json(vendorCreateResponseSchema.parse({ vendor: vendorJson(result.value.vendor) }));
}

/** True when the body has no reason, or a blank one: the answer is reason_required, not a generic invalid_input. */
function isMissingOrEmptyReason(body: unknown): boolean {
  if (typeof body !== "object" || body === null) return true;
  const reason = (body as { reason?: unknown }).reason;
  return typeof reason !== "string" || reason.trim().length === 0;
}

/** POST /v1/coproperties/:coproperty_id/vendors/:vendor_id/contracts. admin_ph and director. Idempotency-Key required. */
export async function handleCreateContract(
  request: Request,
  copropertyId: string,
  vendorId: string,
  repo: ProveedoresRepository = defaultRepo(),
): Promise<Response> {
  const entered = await enter(request, copropertyId, CONTRACT_WRITE_ROLES);
  if ("response" in entered) return entered.response;
  const key = idempotencyKeyOf(request);
  if (key === null) return failure("idempotency_key_required");
  if (!isUuid(vendorId)) return failure("vendor_not_found");
  const body = await readJson(request);
  if (body instanceof Response) return body;
  const parsed = contractCreateBodySchema.safeParse(body);
  if (!parsed.success) return failure("invalid_input");
  const data = parsed.data;

  const result: Result<{ contract: ContractRecord; created: boolean }> = await createContract(
    repo,
    entered.scope,
    vendorId,
    {
      idempotencyKey: key,
      startsOn: data.starts_on,
      endsOn: data.ends_on,
      amountMinor: BigInt(data.amount_minor),
      currency: data.currency ?? null,
      slaText: data.sla_text ?? null,
      documentRef: data.document_ref ?? null,
    },
  );
  if (!result.ok) return fromResult(result);
  const payload = contractCreateResponseSchema.parse({ contract: contractJson(result.value.contract) });
  return Response.json(payload, { status: result.value.created ? 201 : 200 });
}

/** GET /v1/coproperties/:coproperty_id/vendors/:vendor_id/contracts. Read roles per spec §3. */
export async function handleListContracts(
  request: Request,
  copropertyId: string,
  vendorId: string,
  repo: ProveedoresRepository = defaultRepo(),
): Promise<Response> {
  const entered = await enter(request, copropertyId, READ_ROLES);
  if ("response" in entered) return entered.response;
  if (!isUuid(vendorId)) return failure("vendor_not_found");
  const result = await listContracts(repo, entered.scope, vendorId);
  if (!result.ok) return fromResult(result);
  return Response.json(contractListResponseSchema.parse({ items: result.value.map(contractJson) }));
}
