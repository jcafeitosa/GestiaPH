// M16 HTTP layer (docs/specs/modulos/M16-documentos-contratos.md §6). Handlers authenticate, check the role matrix, parse
// and validate input, and map service errors to the error catalog. Business rules live in rules.ts and service.ts.
import { Role } from "../../auth/roles.ts";
import { env } from "../../env.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
	canApproveCategory,
	canDo,
	canEditCategory,
	DOCUMENT_MAX_BYTES,
	editableCategories,
	hasNoDocumentAccess,
	isDocumentCategory,
	isDocumentMimeType,
	normalizeTitle,
	SHA256_HEX,
	UUID_RE,
} from "./rules.ts";
import {
	addVersion,
	approveAsset,
	archiveAsset,
	CategoryNotPublishableError,
	createAsset,
	DocumentNotFoundError,
	getAsset,
	grantDownload,
	HashMismatchError,
	IdempotencyConflictError,
	InvalidTransitionError,
	JurisdictionRuleMissingError,
	listAccessLog,
	listAssets,
	listFolders,
	publishAsset,
	QuorumNotMetError,
	redeemDownloadGrant,
	returnToDraft,
	softDeleteAsset,
	submitForReview,
	type UploadInput,
} from "./service.ts";

const IDEMPOTENCY_MIN = 8;
const IDEMPOTENCY_MAX = 128;

async function context(request: Request): Promise<TenantContext | Response> {
	const ctx = await requireTenantContext(request);
	if (ctx instanceof Response) return ctx;
	if (hasNoDocumentAccess(ctx.roles)) return errorResponse("forbiddenRole");
	return ctx;
}

function idempotencyKey(request: Request): { key: string | null } | Response {
	const raw = request.headers.get("idempotency-key");
	if (raw === null) return { key: null };
	const key = raw.trim();
	if (key.length < IDEMPOTENCY_MIN || key.length > IDEMPOTENCY_MAX)
		return errorResponse("validationFailed", { field: "Idempotency-Key" });
	return { key };
}

function page(url: URL): { limit: number; offset: number } | null {
	const limit = url.searchParams.has("limit")
		? Number(url.searchParams.get("limit"))
		: 50;
	const offset = url.searchParams.has("offset")
		? Number(url.searchParams.get("offset"))
		: 0;
	if (!Number.isInteger(limit) || limit < 1 || limit > 100) return null;
	if (!Number.isInteger(offset) || offset < 0) return null;
	return { limit, offset };
}

/** Maps a service error to the response the spec defines. Unknown errors propagate (the request transaction rolls back). */
function mapError(err: unknown): Response {
	if (err instanceof DocumentNotFoundError)
		return errorResponse("documentNotFound");
	if (err instanceof InvalidTransitionError)
		return errorResponse("documentInvalidTransition");
	if (err instanceof HashMismatchError)
		return errorResponse("documentHashMismatch");
	if (err instanceof JurisdictionRuleMissingError)
		return errorResponse("jurisdictionRuleMissing");
	if (err instanceof IdempotencyConflictError)
		return errorResponse("idempotencyConflict");
	if (err instanceof QuorumNotMetError) return errorResponse("quorumNotMet");
	if (err instanceof CategoryNotPublishableError)
		return errorResponse("validationFailed", {
			reason: "category_not_publishable",
		});
	throw err;
}

async function readJson(
	request: Request,
): Promise<Record<string, unknown> | null> {
	const body: unknown = await request.json().catch(() => undefined);
	return body && typeof body === "object" && !Array.isArray(body)
		? (body as Record<string, unknown>)
		: null;
}

const MIME_BY_EXTENSION: Record<string, string> = {
	pdf: "application/pdf",
	png: "image/png",
	jpg: "image/jpeg",
	jpeg: "image/jpeg",
	docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
	xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

/** Browsers sometimes send an empty type for DOCX/XLSX; fall back to the extension (the allow-list still applies). */
function mimeFromName(name: string): string {
	return MIME_BY_EXTENSION[name.split(".").pop()?.toLowerCase() ?? ""] ?? "";
}

type ParsedUpload =
	| { upload: UploadInput; fields: Record<string, string> }
	| Response;

/** Reads the multipart body (`file`, `sha256`, optional `mime_type`, `size_bytes`). Rejects before the bytes are stored. */
async function parseUpload(
	request: Request,
	key: string | null,
): Promise<ParsedUpload> {
	const declared = Number(request.headers.get("content-length") ?? "0");
	if (declared > DOCUMENT_MAX_BYTES + 64 * 1024)
		return errorResponse("documentFileTooLarge");
	let form: Awaited<ReturnType<Request["formData"]>>;
	try {
		form = await request.formData();
	} catch {
		return errorResponse("validationFailed", { field: "body" });
	}
	const file = form.get("file");
	const sha = form.get("sha256");
	if (
		!(file instanceof File) ||
		typeof sha !== "string" ||
		!SHA256_HEX.test(sha.toLowerCase())
	) {
		return errorResponse("validationFailed", {
			field: !(file instanceof File) ? "file" : "sha256",
		});
	}
	if (file.size === 0)
		return errorResponse("validationFailed", { field: "file" });
	if (file.size > DOCUMENT_MAX_BYTES)
		return errorResponse("documentFileTooLarge");
	const mimeField = form.get("mime_type");
	const mimeType = (
		typeof mimeField === "string" && mimeField
			? mimeField
			: file.type || mimeFromName(file.name)
	).toLowerCase();
	if (!isDocumentMimeType(mimeType))
		return errorResponse("documentUnsupportedMedia");
	const sizeField = form.get("size_bytes");
	if (
		typeof sizeField === "string" &&
		sizeField !== "" &&
		Number(sizeField) !== file.size
	) {
		return errorResponse("validationFailed", { field: "size_bytes" });
	}
	const bytes = new Uint8Array(await file.arrayBuffer());
	const fields: Record<string, string> = {};
	for (const [name, value] of form.entries())
		if (typeof value === "string") fields[name] = value;
	return {
		upload: {
			bytes,
			clientSha256: sha.toLowerCase(),
			mimeType,
			fileName: file.name ? file.name.slice(0, 200) : null,
			idempotencyKey: key,
		},
		fields,
	};
}

// ---- routes ----------------------------------------------------------------------------------------------------------------------

export async function handleListFolders(request: Request): Promise<Response> {
	const ctx = await context(request);
	if (ctx instanceof Response) return ctx;
	return Response.json({ items: await listFolders(ctx) });
}

export async function handleCreateAsset(request: Request): Promise<Response> {
	const ctx = await context(request);
	if (ctx instanceof Response) return ctx;
	// Role-only pre-check before the multipart body is parsed: a role that edits no category gets 403, not 422.
	// The category-specific check after parsing still applies (accountant edits FIN only).
	if (editableCategories(ctx.roles).length === 0)
		return errorResponse("forbiddenRole");
	const idem = idempotencyKey(request);
	if (idem instanceof Response) return idem;
	const parsed = await parseUpload(request, idem.key);
	if (parsed instanceof Response) return parsed;
	const category = parsed.fields.category;
	const title = normalizeTitle(parsed.fields.title);
	if (!isDocumentCategory(category) || !title)
		return errorResponse("validationFailed", {
			field: !isDocumentCategory(category) ? "category" : "title",
		});
	if (!canEditCategory(ctx.roles, category))
		return errorResponse("forbiddenRole");
	try {
		const { value, replayed } = await createAsset(ctx, {
			...parsed.upload,
			category,
			title,
		});
		return Response.json(
			{ asset: value },
			{
				status: 201,
				headers: replayed ? { "idempotent-replayed": "true" } : undefined,
			},
		);
	} catch (err) {
		return mapError(err);
	}
}

export async function handleListAssets(request: Request): Promise<Response> {
	const ctx = await context(request);
	if (ctx instanceof Response) return ctx;
	const url = new URL(request.url);
	const categoryRaw = url.searchParams.get("category");
	if (categoryRaw !== null && !isDocumentCategory(categoryRaw))
		return errorResponse("validationFailed", { field: "category" });
	const paging = page(url);
	if (!paging) return errorResponse("validationFailed", { field: "limit" });
	const result = await listAssets(ctx, {
		category: categoryRaw ?? undefined,
		...paging,
	});
	return Response.json(result);
}

async function withAsset(
	request: Request,
	id: string,
	run: (
		ctx: TenantContext,
		asset: Awaited<ReturnType<typeof getAsset>>,
	) => Promise<Response>,
	allowed?: (roles: readonly string[]) => boolean,
): Promise<Response> {
	const ctx = await context(request);
	if (ctx instanceof Response) return ctx;
	// Role-only capabilities are checked before the asset is loaded, so a role without the capability gets 403 for any id and
	// cannot probe which assets exist.
	if (allowed && !allowed(ctx.roles)) return errorResponse("forbiddenRole");
	if (!UUID_RE.test(id)) return errorResponse("documentNotFound");
	try {
		const asset = await getAsset(ctx, id);
		return await run(ctx, asset);
	} catch (err) {
		return mapError(err);
	}
}

export function handleGetAsset(
	request: Request,
	id: string,
): Promise<Response> {
	return withAsset(request, id, async (_ctx, asset) =>
		Response.json({ asset }),
	);
}

export function handleAddVersion(
	request: Request,
	id: string,
): Promise<Response> {
	return withAsset(request, id, async (ctx, asset) => {
		if (!canEditCategory(ctx.roles, asset.category))
			return errorResponse("forbiddenRole");
		const idem = idempotencyKey(request);
		if (idem instanceof Response) return idem;
		const parsed = await parseUpload(request, idem.key);
		if (parsed instanceof Response) return parsed;
		const { value, replayed } = await addVersion(ctx, id, parsed.upload);
		return Response.json(
			{ version: value },
			{
				status: 201,
				headers: replayed ? { "idempotent-replayed": "true" } : undefined,
			},
		);
	}, (roles) => editableCategories(roles).length > 0);
}

export function handleSubmitReview(
	request: Request,
	id: string,
): Promise<Response> {
	return withAsset(request, id, async (ctx, asset) => {
		if (!canEditCategory(ctx.roles, asset.category))
			return errorResponse("forbiddenRole");
		return Response.json({ asset: await submitForReview(ctx, id) });
	}, (roles) => editableCategories(roles).length > 0);
}

export function handleReturnToDraft(
	request: Request,
	id: string,
): Promise<Response> {
	return withAsset(request, id, async (ctx, asset) => {
		if (!canEditCategory(ctx.roles, asset.category))
			return errorResponse("forbiddenRole");
		return Response.json({ asset: await returnToDraft(ctx, id) });
	}, (roles) => editableCategories(roles).length > 0);
}

export function handleApprove(request: Request, id: string): Promise<Response> {
	return withAsset(
		request,
		id,
		async (ctx, asset) => {
			// §3: consejero and presidente_consejo approve any category; tesorero_consejo approves FIN only.
			if (!canApproveCategory(ctx.roles, asset.category))
				return errorResponse("forbiddenRole");
			const body = await readJson(request);
			const envelopeId = body?.envelope_id;
			if (
				typeof envelopeId !== "string" ||
				envelopeId.length < 1 ||
				envelopeId.length > 64
			)
				return errorResponse("validationFailed", { field: "envelope_id" });
			return Response.json({ asset: await approveAsset(ctx, id, envelopeId) });
		},
		(roles) => canDo(roles, "approve"),
	);
}

export function handlePublish(request: Request, id: string): Promise<Response> {
	return withAsset(
		request,
		id,
		async (ctx) => {
			const body = await readJson(request);
			const versionId = body?.version_id;
			if (typeof versionId !== "string" || !UUID_RE.test(versionId))
				return errorResponse("validationFailed", { field: "version_id" });
			return Response.json(
				{ publication: await publishAsset(ctx, id, versionId) },
				{ status: 201 },
			);
		},
		(roles) => canDo(roles, "publish"),
	);
}

export function handleArchive(request: Request, id: string): Promise<Response> {
	return withAsset(
		request,
		id,
		async (ctx) => {
			return Response.json({ asset: await archiveAsset(ctx, id) });
		},
		(roles) => canDo(roles, "archive"),
	);
}

export function handleDeleteAsset(
	request: Request,
	id: string,
): Promise<Response> {
	return withAsset(
		request,
		id,
		async (ctx) => {
			await softDeleteAsset(ctx, id);
			return new Response(null, { status: 204 });
		},
		(roles) => canDo(roles, "archive"),
	);
}

export function handleDownload(
	request: Request,
	id: string,
): Promise<Response> {
	return withAsset(request, id, async (ctx) => {
		return Response.json(
			{ download: await grantDownload(ctx, id) },
			{ headers: { "cache-control": "no-store" } },
		);
	});
}

export function handleAccessLog(
	request: Request,
	id: string,
): Promise<Response> {
	return withAsset(
		request,
		id,
		async (ctx) => {
			const paging = page(new URL(request.url));
			if (!paging) return errorResponse("validationFailed", { field: "limit" });
			return Response.json(await listAccessLog(ctx, id, paging));
		},
		(roles) => canDo(roles, "log"),
	);
}

/** G-LEGAL-ESIGN (M16 RN-8, T-5): no envelope is created while the gate is closed. The gate comes from configuration. */
export function handleSignatureRequest(
	request: Request,
	id: string,
): Promise<Response> {
	return withAsset(
		request,
		id,
		async () => {
			if (!env.DOCUMENTS.DOCUMENT_ESIGN_GATE_OPEN)
				return errorResponse("signatureGateClosed");
			// The gate is open but the M36 envelope flow does not exist yet (F4). Fail closed instead of faking an envelope.
			return Response.json(
				{
					error: "signature_flow_unavailable",
					message: "El flujo de firma de M36 aún no está disponible.",
				},
				{ status: 501 },
			);
		},
		(roles) => roles.includes(Role.ADMIN_PH),
	);
}

/** M38 bridge (RN-6, T-7): metadata only, and only after Google is connected. Nothing is connected yet (G-GOOGLE-WORKSPACE). */
export async function handleDriveLink(request: Request): Promise<Response> {
	const ctx = await context(request);
	if (ctx instanceof Response) return ctx;
	if (!ctx.roles.includes(Role.DIRECTOR)) return errorResponse("forbiddenRole");
	return errorResponse("googleNotConnected");
}

/**
 * Serves the bytes of a single-use signed URL. No session: the HMAC covers grant, coproperty, asset, version, actor and expiry,
 * and the grant row is consumed atomically. Always an attachment of an opaque type so uploaded content never runs in the app origin.
 */
export async function handleFile(
	request: Request,
	copropertyId: string,
	grantId: string,
): Promise<Response> {
	const url = new URL(request.url);
	const assetId = url.searchParams.get("asset") ?? "";
	const versionId = url.searchParams.get("version") ?? "";
	const actorUserId = url.searchParams.get("actor") ?? "";
	const expires = Number(url.searchParams.get("expires"));
	const sig = url.searchParams.get("sig") ?? "";
	if (
		![copropertyId, grantId, assetId, versionId].every((p) =>
			UUID_RE.test(p),
		) ||
		actorUserId.length === 0 ||
		!/^[0-9a-f]+$/.test(sig)
	) {
		return errorResponse("documentNotFound");
	}
	const result = await redeemDownloadGrant(
		{ grantId, copropertyId, assetId, versionId, actorUserId },
		expires,
		sig,
	);
	if (!result) return errorResponse("documentNotFound");
	const { bytes } = result;
	return new Response(bytes, {
		headers: {
			"content-type": "application/octet-stream",
			"content-disposition": "attachment",
			"content-length": String(bytes.byteLength),
			"cache-control": "private, no-store",
			"x-content-type-options": "nosniff",
			"content-security-policy": "sandbox",
		},
	});
}
