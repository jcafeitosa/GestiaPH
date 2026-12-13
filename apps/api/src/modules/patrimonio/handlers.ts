// M23 HTTP layer (docs/specs/modulos/M23-patrimonio.md §6). Handlers authenticate, check the capability of the role matrix
// before they load any row (so a role without the capability gets 403 for every id and cannot probe which assets exist),
// parse and validate input, and map service errors to the error catalog. Business rules live in rules.ts and service.ts.
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  ASSET_CATEGORIES,
  ASSET_STATUSES,
  can,
  hasAnyPatrimonioRole,
  isUuid,
  parseAssetPatch,
  parseDecommission,
  parseDocumentLink,
  parseNewAsset,
  parseWorkLink,
  type Capability,
} from "./rules.ts";
import {
  AssetCodeDuplicatedError,
  AssetDateOrderError,
  AssetDecommissionedError,
  AssetDocumentLinkedError,
  AssetDocumentNotFoundError,
  AssetInvalidTransitionError,
  AssetLinkNotFoundError,
  AssetNotFoundError,
  AssetResponsibleInvalidError,
  CouncilApprovalInvalidError,
  CouncilApprovalUsedError,
  decommissionAsset,
  exportInventory,
  getAsset,
  IdempotencyConflictError,
  JurisdictionRuleMissingError,
  linkDocumentAsset,
  linkWorkTask,
  listActivity,
  listAlerts,
  listAssets,
  listDocumentLinks,
  listWorkLinks,
  createAsset,
  summaryReport,
  unlinkDocumentAsset,
  unlinkWorkTask,
  updateAsset,
  WorkTaskLinkedError,
  WorkTaskNotFoundError,
} from "./service.ts";

const IDEMPOTENCY_MIN = 8;
const IDEMPOTENCY_MAX = 128;

async function context(request: Request, cap: Capability): Promise<TenantContext | Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAnyPatrimonioRole(ctx.roles) || !can(ctx.roles, cap)) return errorResponse("forbiddenRole");
  return ctx;
}

function idempotencyKey(request: Request): { key: string | null } | Response {
  const raw = request.headers.get("idempotency-key");
  if (raw === null) return { key: null };
  const key = raw.trim();
  if (key.length < IDEMPOTENCY_MIN || key.length > IDEMPOTENCY_MAX) return errorResponse("validationFailed", { field: "Idempotency-Key" });
  return { key };
}

function page(url: URL): { limit: number; offset: number } | null {
  const limit = url.searchParams.has("limit") ? Number(url.searchParams.get("limit")) : 50;
  const offset = url.searchParams.has("offset") ? Number(url.searchParams.get("offset")) : 0;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) return null;
  if (!Number.isInteger(offset) || offset < 0) return null;
  return { limit, offset };
}

/** Maps a service error to the response the spec defines. Unknown errors propagate (the request transaction rolls back). */
function mapError(err: unknown): Response {
  if (err instanceof AssetNotFoundError) return errorResponse("assetNotFound");
  if (err instanceof AssetCodeDuplicatedError) return errorResponse("assetCodeDuplicated");
  if (err instanceof AssetInvalidTransitionError) return errorResponse("assetInvalidTransition");
  if (err instanceof AssetDecommissionedError) return errorResponse("assetDecommissioned");
  if (err instanceof AssetDateOrderError) return errorResponse("validationFailed", { field: "warranty_until" });
  if (err instanceof CouncilApprovalInvalidError) return errorResponse("assetCouncilApprovalInvalid");
  if (err instanceof WorkTaskNotFoundError) return errorResponse("assetWorkTaskNotFound");
  if (err instanceof WorkTaskLinkedError) return errorResponse("assetWorkTaskLinked");
  if (err instanceof AssetDocumentNotFoundError) return errorResponse("assetDocumentNotFound");
  if (err instanceof AssetDocumentLinkedError) return errorResponse("assetDocumentLinked");
  if (err instanceof AssetLinkNotFoundError) return errorResponse("assetLinkNotFound");
  if (err instanceof AssetResponsibleInvalidError) return errorResponse("assetResponsibleInvalid");
  if (err instanceof CouncilApprovalUsedError) return errorResponse("assetApprovalUsed");
  if (err instanceof JurisdictionRuleMissingError) return errorResponse("jurisdictionRuleMissing");
  if (err instanceof IdempotencyConflictError) return errorResponse("idempotencyConflict");
  throw err;
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => undefined);
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
}

function replayHeaders(replayed: boolean): Record<string, string> | undefined {
  return replayed ? { "idempotent-replayed": "true" } : undefined;
}

/** Role check first, then the id shape, then the row (through `run`). Unknown and foreign ids are both 404. */
async function withAsset(
  request: Request,
  cap: Capability,
  id: string,
  run: (ctx: TenantContext) => Promise<Response>,
): Promise<Response> {
  const ctx = await context(request, cap);
  if (ctx instanceof Response) return ctx;
  if (!isUuid(id)) return errorResponse("assetNotFound");
  try {
    return await run(ctx);
  } catch (err) {
    return mapError(err);
  }
}

// ---- routes ------------------------------------------------------------------------------------------------------------------------

export async function handleListAssets(request: Request): Promise<Response> {
  const ctx = await context(request, "view");
  if (ctx instanceof Response) return ctx;
  const url = new URL(request.url);
  const categoryRaw = url.searchParams.get("category");
  if (categoryRaw !== null && !(ASSET_CATEGORIES as readonly string[]).includes(categoryRaw)) {
    return errorResponse("validationFailed", { field: "category" });
  }
  const statusRaw = url.searchParams.get("status");
  if (statusRaw !== null && !(ASSET_STATUSES as readonly string[]).includes(statusRaw)) {
    return errorResponse("validationFailed", { field: "status" });
  }
  const paging = page(url);
  if (!paging) return errorResponse("validationFailed", { field: "limit" });
  return Response.json(
    await listAssets(ctx, {
      category: (categoryRaw ?? undefined) as never,
      status: (statusRaw ?? undefined) as never,
      ...paging,
    }),
  );
}

export async function handleCreateAsset(request: Request): Promise<Response> {
  const ctx = await context(request, "create");
  if (ctx instanceof Response) return ctx;
  const idem = idempotencyKey(request);
  if (idem instanceof Response) return idem;
  const body = await readJson(request);
  if (!body) return errorResponse("validationFailed", { field: "body" });
  const parsed = parseNewAsset(body);
  if (!parsed.ok) return errorResponse("validationFailed", { field: parsed.field });
  try {
    const { value, replayed } = await createAsset(ctx, parsed.value, idem.key);
    return Response.json({ asset: value }, { status: 201, headers: replayHeaders(replayed) });
  } catch (err) {
    return mapError(err);
  }
}

export function handleGetAsset(request: Request, id: string): Promise<Response> {
  return withAsset(request, "view", id, async (ctx) => Response.json({ asset: await getAsset(ctx, id) }));
}

/**
 * Edits an asset. admin_ph may change every field. staff (jefe de mantenimiento) may change the status only (§3). The role
 * check runs before the body is read, and a staff member who sends any other key is refused before anything is loaded.
 */
export async function handlePatchAsset(request: Request, id: string): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  const full = can(ctx.roles, "edit");
  if (!hasAnyPatrimonioRole(ctx.roles) || (!full && !can(ctx.roles, "changeStatus"))) return errorResponse("forbiddenRole");
  if (!isUuid(id)) return errorResponse("assetNotFound");
  const body = await readJson(request);
  if (!body) return errorResponse("validationFailed", { field: "body" });
  const parsed = parseAssetPatch(body);
  if (!parsed.ok) return errorResponse("validationFailed", { field: parsed.field });
  if (!full && parsed.value.keys.some((k) => k !== "status")) return errorResponse("forbiddenRole");
  try {
    return Response.json({ asset: await updateAsset(ctx, id, parsed.value) });
  } catch (err) {
    return mapError(err);
  }
}

/** Baja (D-3). admin_ph only; the council confirmation is optional and checked as an approved M36 approval. */
export function handleDecommissionAsset(request: Request, id: string): Promise<Response> {
  return withAsset(request, "decommission", id, async (ctx) => {
    const body = await readJson(request);
    if (!body) return errorResponse("validationFailed", { field: "body" });
    const parsed = parseDecommission(body);
    if (!parsed.ok) return errorResponse("validationFailed", { field: parsed.field });
    return Response.json({ asset: await decommissionAsset(ctx, id, parsed.value) });
  });
}

export function handleListActivity(request: Request, id: string): Promise<Response> {
  return withAsset(request, "history", id, async (ctx) => {
    const paging = page(new URL(request.url));
    if (!paging) return errorResponse("validationFailed", { field: "limit" });
    return Response.json(await listActivity(ctx, id, paging));
  });
}

export function handleListWorkLinks(request: Request, id: string): Promise<Response> {
  return withAsset(request, "history", id, async (ctx) => {
    const paging = page(new URL(request.url));
    if (!paging) return errorResponse("validationFailed", { field: "limit" });
    return Response.json(await listWorkLinks(ctx, id, paging));
  });
}

export function handleLinkWorkTask(request: Request, id: string): Promise<Response> {
  return withAsset(request, "linkWork", id, async (ctx) => {
    const idem = idempotencyKey(request);
    if (idem instanceof Response) return idem;
    const body = await readJson(request);
    if (!body) return errorResponse("validationFailed", { field: "body" });
    const parsed = parseWorkLink(body);
    if (!parsed.ok) return errorResponse("validationFailed", { field: parsed.field });
    const { value, replayed } = await linkWorkTask(ctx, id, parsed.value.workTaskId, idem.key);
    return Response.json({ link: value }, { status: 201, headers: replayHeaders(replayed) });
  });
}

/** Soft unlink of an M11 work task (M6). Same capability as the link: admin_ph and staff. */
export function handleUnlinkWorkTask(request: Request, id: string, linkId: string): Promise<Response> {
  return withAsset(request, "linkWork", id, async (ctx) => {
    if (!isUuid(linkId)) return errorResponse("assetLinkNotFound");
    return Response.json({ link: await unlinkWorkTask(ctx, id, linkId) });
  });
}

export function handleListDocumentLinks(request: Request, id: string): Promise<Response> {
  return withAsset(request, "view", id, async (ctx) => Response.json(await listDocumentLinks(ctx, id)));
}

export function handleLinkDocument(request: Request, id: string): Promise<Response> {
  return withAsset(request, "linkDocument", id, async (ctx) => {
    const idem = idempotencyKey(request);
    if (idem instanceof Response) return idem;
    const body = await readJson(request);
    if (!body) return errorResponse("validationFailed", { field: "body" });
    const parsed = parseDocumentLink(body);
    if (!parsed.ok) return errorResponse("validationFailed", { field: parsed.field });
    const { value, replayed } = await linkDocumentAsset(ctx, id, parsed.value.documentAssetId, idem.key);
    return Response.json({ link: value }, { status: 201, headers: replayHeaders(replayed) });
  });
}

export function handleUnlinkDocument(request: Request, id: string, linkId: string): Promise<Response> {
  return withAsset(request, "linkDocument", id, async (ctx) => {
    if (!isUuid(linkId)) return errorResponse("assetLinkNotFound");
    return Response.json({ link: await unlinkDocumentAsset(ctx, id, linkId) });
  });
}

export async function handleAlerts(request: Request): Promise<Response> {
  const ctx = await context(request, "alerts");
  if (ctx instanceof Response) return ctx;
  try {
    return Response.json(await listAlerts(ctx));
  } catch (err) {
    return mapError(err);
  }
}

export async function handleSummaryReport(request: Request): Promise<Response> {
  const ctx = await context(request, "report");
  if (ctx instanceof Response) return ctx;
  return Response.json(await summaryReport(ctx));
}

/**
 * Inventory CSV for the assembly (M23-7). A JSON envelope, so the contract is a typed schema: the client saves `csv` as
 * `fileName`. Never cached. Value columns are present only when `includesValue` is true.
 */
export async function handleExportInventory(request: Request): Promise<Response> {
  const ctx = await context(request, "export");
  if (ctx instanceof Response) return ctx;
  const { csv, count, includesValue } = await exportInventory(ctx);
  return Response.json(
    { fileName: "patrimonio-inventario.csv", contentType: "text/csv", count, includesValue, csv },
    { headers: { "cache-control": "private, no-store" } },
  );
}
