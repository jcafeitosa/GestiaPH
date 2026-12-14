// M16 service (docs/specs/modulos/M16-documentos-contratos.md §4-§7). Every function runs in withTenantContext, so it
// joins the request transaction (one commit or rollback per request) and RLS limits every row to the active coproperty.
// Events go to the event store in the same transaction (ADR-024, the outbox of ADR-020).
import { createHash } from "node:crypto";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { isUniqueViolation } from "../../db/pg-errors.ts";
import {
	approval,
	coproperties,
	documentAccessLog,
	documentApprovalUses,
	documentAssets,
	documentDownloadGrants,
	documentFolders,
	documentPublications,
	documentVersions,
	jurisdictionRules,
} from "../../db/schema.ts";
import { appendEvents, currentStreamVersion } from "../../events/event-store.ts";
import { approvalConsumptionStore } from "../approvals-signature/consumption-store.ts";
import { DomainError } from "../approvals-signature/domain.ts";
import { type DbTx, withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
	canViewAsset,
	DOWNLOAD_URL_TTL_SECONDS,
	type DocumentAction,
	type DocumentCategory,
	type DocumentStatus,
	isResident,
	nextStatus,
	RESIDENT_CATEGORIES,
	viewableCategories,
} from "./rules.ts";
import {
	type GrantBinding,
	getDocumentStorage,
	signGrant,
	storageKey,
	verifyGrant,
} from "./storage.ts";

// ---- errors (handlers map them to the error catalog) -----------------------------------------------------------------------

export class DocumentNotFoundError extends Error {}
export class InvalidTransitionError extends Error {}
export class HashMismatchError extends Error {}
export class JurisdictionRuleMissingError extends Error {}
export class IdempotencyConflictError extends Error {}
export class QuorumNotMetError extends Error {}
export class ForbiddenDocumentError extends Error {}
export class CategoryNotPublishableError extends Error {}

// ---- country package registry (M16 §8, D-7) -----------------------------------------------------------------------------------

/** Countries that have a document package in code. CO is the only one in this phase; others need an ADR and a legal review. */
const SUPPORTED_COUNTRY_PACKAGES: readonly string[] = ["CO"];

const FOLDER_NAMES: Record<DocumentCategory, string> = {
	GOV: "Gobierno y actas",
	REG: "Reglamento",
	LEG: "Jurídico",
	FIN: "Financiero",
	PRV: "Proveedores y contratos",
	INS: "Seguros",
	SST: "Seguridad y salud en el trabajo",
};

/** 422 JURISDICTION_RULE_MISSING: the country has no package in code or no `document.package` rule row. No default country. */
async function assertCountryPackage(
	tx: DbTx,
	countryCode: string,
): Promise<void> {
	if (!SUPPORTED_COUNTRY_PACKAGES.includes(countryCode))
		throw new JurisdictionRuleMissingError(countryCode);
	const rows = await tx
		.select({ ruleKey: jurisdictionRules.ruleKey })
		.from(jurisdictionRules)
		.where(
			and(
				eq(jurisdictionRules.countryCode, countryCode),
				eq(jurisdictionRules.ruleKey, "document.package"),
				sql`${jurisdictionRules.validFrom} <= current_date`,
			),
		)
		.limit(1);
	if (rows.length === 0) throw new JurisdictionRuleMissingError(countryCode);
}

async function copropertyCountry(
	tx: DbTx,
	ctx: TenantContext,
): Promise<string> {
	const [row] = await tx
		.select({ countryCode: coproperties.countryCode })
		.from(coproperties)
		.where(eq(coproperties.id, ctx.copropertyId))
		.limit(1);
	if (!row) throw new DocumentNotFoundError("coproperty");
	return row.countryCode;
}

// ---- views ----------------------------------------------------------------------------------------------------------------------

export type VersionView = {
	id: string;
	versionNo: number;
	sha256: string;
	sizeBytes: number;
	mimeType: string;
	fileName: string | null;
	createdAt: string;
	supersededAt: string | null;
};

export type AssetView = {
	id: string;
	folderId: string;
	category: DocumentCategory;
	title: string;
	status: DocumentStatus;
	currentVersion: VersionView | null;
	approvalId: string | null;
	createdAt: string;
	updatedAt: string;
};

function versionView(v: typeof documentVersions.$inferSelect): VersionView {
	return {
		id: v.id,
		versionNo: v.versionNo,
		sha256: v.sha256,
		sizeBytes: v.sizeBytes,
		mimeType: v.mimeType,
		fileName: v.fileName,
		createdAt: v.createdAt.toISOString(),
		supersededAt: v.supersededAt?.toISOString() ?? null,
	};
}

function assetView(
	a: typeof documentAssets.$inferSelect,
	category: DocumentCategory,
	version: typeof documentVersions.$inferSelect | null,
): AssetView {
	return {
		id: a.id,
		folderId: a.folderId,
		category,
		title: a.title,
		status: a.status as DocumentStatus,
		currentVersion: version ? versionView(version) : null,
		approvalId: a.approvalId,
		createdAt: a.createdAt.toISOString(),
		updatedAt: a.updatedAt.toISOString(),
	};
}

async function loadAsset(
	tx: DbTx,
	ctx: TenantContext,
	id: string,
	opts: { forUpdate?: boolean } = {},
) {
	const q = tx
		.select({ asset: documentAssets, category: documentFolders.category })
		.from(documentAssets)
		.innerJoin(
			documentFolders,
			and(
				eq(documentFolders.id, documentAssets.folderId),
				eq(documentFolders.copropertyId, documentAssets.copropertyId),
			),
		)
		.where(
			and(
				eq(documentAssets.id, id),
				eq(documentAssets.copropertyId, ctx.copropertyId),
				isNull(documentAssets.deletedAt),
			),
		)
		.limit(1);
	const [row] = opts.forUpdate
		? await q.for("update", { of: documentAssets })
		: await q;
	return row ?? null;
}

async function loadVersion(
	tx: DbTx,
	ctx: TenantContext,
	versionId: string | null,
) {
	if (!versionId) return null;
	const [v] = await tx
		.select()
		.from(documentVersions)
		.where(
			and(
				eq(documentVersions.id, versionId),
				eq(documentVersions.copropertyId, ctx.copropertyId),
			),
		)
		.limit(1);
	return v ?? null;
}

/** Visible asset or DocumentNotFoundError. A hidden asset is indistinguishable from a missing one (404, even for another tenant). */
async function readableAsset(
	tx: DbTx,
	ctx: TenantContext,
	id: string,
	opts: { forUpdate?: boolean } = {},
) {
	const row = await loadAsset(tx, ctx, id, opts);
	if (!row) throw new DocumentNotFoundError(id);
	const category = row.category as DocumentCategory;
	if (canViewAsset(ctx.roles, category, row.asset.status as DocumentStatus))
		return row;
	// D-11: a resident keeps reading the active publication while a newer draft of the asset is in review.
	if (
		isResident(ctx.roles) &&
		(RESIDENT_CATEGORIES as readonly string[]).includes(category) &&
		row.asset.status !== "archived"
	) {
		if (await publishedVersion(tx, ctx, id)) return row;
	}
	throw new DocumentNotFoundError(id);
}

// ---- events --------------------------------------------------------------------------------------------------------------------------

async function emit(
	tx: DbTx,
	ctx: TenantContext,
	countryCode: string,
	assetId: string,
	type:
		| "document.version.created.v1"
		| "document.asset.published.v1"
		| "document.asset.archived.v1",
	extra: Record<string, unknown>,
): Promise<void> {
	const streamId = `document:${assetId}`;
	await appendEvents(tx, {
		copropertyId: ctx.copropertyId,
		countryCode,
		streamId,
		expectedVersion: await currentStreamVersion(tx, ctx.copropertyId, streamId),
		events: [
			{
				type,
				actorUserId: ctx.userId,
				payload: {
					coproperty_id: ctx.copropertyId,
					country_code: countryCode,
					asset_id: assetId,
					actor_user_id: ctx.userId,
					...extra,
				},
			},
		],
	});
}

// ---- queries -------------------------------------------------------------------------------------------------------------------------

export async function listFolders(ctx: TenantContext) {
	return withTenantContext(ctx, async (tx) => {
		const rows = await tx
			.select({
				id: documentFolders.id,
				category: documentFolders.category,
				name: documentFolders.name,
			})
			.from(documentFolders)
			.where(eq(documentFolders.copropertyId, ctx.copropertyId))
			.orderBy(asc(documentFolders.category));
		// Residents only learn about folders that hold a published asset they may read.
		if (!isResident(ctx.roles)) {
			const cats = new Set<string>(viewableCategories(ctx.roles));
			return rows.filter((r) => cats.has(r.category));
		}
		const published = await tx
			.selectDistinct({ folderId: documentAssets.folderId })
			.from(documentAssets)
			.where(
				and(
					eq(documentAssets.copropertyId, ctx.copropertyId),
					eq(documentAssets.status, "published"),
					isNull(documentAssets.deletedAt),
				),
			);
		const open = new Set(published.map((p) => p.folderId));
		return rows.filter(
			(r) =>
				open.has(r.id) &&
				(RESIDENT_CATEGORIES as readonly string[]).includes(r.category),
		);
	});
}

export async function listAssets(
	ctx: TenantContext,
	opts: { category?: DocumentCategory; limit: number; offset: number },
): Promise<{ items: AssetView[]; total: number }> {
	return withTenantContext(ctx, async (tx) => {
		const resident = isResident(ctx.roles);
		const allowed = resident
			? [...RESIDENT_CATEGORIES]
			: viewableCategories(ctx.roles);
		const cats = opts.category
			? allowed.filter((c) => c === opts.category)
			: allowed;
		if (cats.length === 0) return { items: [], total: 0 };
		const where = and(
			eq(documentAssets.copropertyId, ctx.copropertyId),
			isNull(documentAssets.deletedAt),
			sql`${documentFolders.category} in (${sql.join(
				cats.map((c) => sql`${c}`),
				sql`, `,
			)})`,
			resident
				? sql`exists (select 1 from document_publication p where p.asset_id = ${documentAssets.id} and p.coproperty_id = ${documentAssets.copropertyId} and p.retired_at is null)`
				: undefined,
		);
		const [{ n } = { n: 0 }] = await tx
			.select({ n: sql<number>`count(*)::int` })
			.from(documentAssets)
			.innerJoin(
				documentFolders,
				and(
					eq(documentFolders.id, documentAssets.folderId),
					eq(documentFolders.copropertyId, documentAssets.copropertyId),
				),
			)
			.where(where);
		const rows = await tx
			.select({
				asset: documentAssets,
				category: documentFolders.category,
				version: documentVersions,
			})
			.from(documentAssets)
			.innerJoin(
				documentFolders,
				and(
					eq(documentFolders.id, documentAssets.folderId),
					eq(documentFolders.copropertyId, documentAssets.copropertyId),
				),
			)
			.leftJoin(
				documentVersions,
				eq(documentVersions.id, documentAssets.currentVersionId),
			)
			.where(where)
			.orderBy(desc(documentAssets.updatedAt), desc(documentAssets.id))
			.limit(opts.limit)
			.offset(opts.offset);
		if (resident) {
			// Residents see the active publication only: its version, never draft metadata or the approval id.
			const items: AssetView[] = [];
			for (const r of rows) {
				const pv = await publishedVersion(tx, ctx, r.asset.id);
				items.push({
					...assetView(r.asset, r.category as DocumentCategory, pv),
					approvalId: null,
					status: "published",
				});
			}
			return { items, total: n };
		}
		return {
			items: rows.map((r) =>
				assetView(r.asset, r.category as DocumentCategory, r.version),
			),
			total: n,
		};
	});
}

export async function getAsset(
	ctx: TenantContext,
	id: string,
): Promise<AssetView> {
	return withTenantContext(ctx, async (tx) => {
		const row = await readableAsset(tx, ctx, id);
		if (isResident(ctx.roles)) {
			const pv = await publishedVersion(tx, ctx, id);
			return {
				...assetView(row.asset, row.category as DocumentCategory, pv),
				approvalId: null,
				status: "published",
			};
		}
		const version = await loadVersion(tx, ctx, row.asset.currentVersionId);
		return assetView(row.asset, row.category as DocumentCategory, version);
	});
}

// ---- writes: upload and versions ---------------------------------------------------------------------------------------------

export type UploadInput = {
	bytes: Uint8Array;
	clientSha256: string;
	mimeType: string;
	fileName: string | null;
	idempotencyKey: string | null;
};

export function sha256Hex(bytes: Uint8Array): string {
	return createHash("sha256").update(bytes).digest("hex");
}

function requestFingerprint(...parts: string[]): string {
	return createHash("sha256").update(parts.join("\n")).digest("hex");
}

export type WriteResult<T> = { value: T; replayed: boolean };

export async function createAsset(
	ctx: TenantContext,
	input: UploadInput & { category: DocumentCategory; title: string },
): Promise<WriteResult<AssetView>> {
	return withTenantContext(ctx, async (tx) => {
		// RN-4: the server hash decides. A client hash that differs rejects the upload before anything is written.
		const serverSha = sha256Hex(input.bytes);
		if (serverSha !== input.clientSha256) throw new HashMismatchError();

		const countryCode = await copropertyCountry(tx, ctx);
		await assertCountryPackage(tx, countryCode);

		const hash = requestFingerprint(
			"asset",
			input.category,
			input.title,
			serverSha,
			input.mimeType,
		);
		if (input.idempotencyKey) {
			const [prior] = await tx
				.select()
				.from(documentAssets)
				.where(
					and(
						eq(documentAssets.copropertyId, ctx.copropertyId),
						eq(documentAssets.idempotencyKey, input.idempotencyKey),
					),
				)
				.limit(1);
			if (prior) {
				if (prior.requestHash !== hash) throw new IdempotencyConflictError();
				const row = await loadAsset(tx, ctx, prior.id);
				if (!row) throw new IdempotencyConflictError();
				const version = await loadVersion(tx, ctx, row.asset.currentVersionId);
				return {
					value: assetView(
						row.asset,
						row.category as DocumentCategory,
						version,
					),
					replayed: true,
				};
			}
		}

		const folderId = await ensureFolder(tx, ctx, countryCode, input.category);
		const assetId = crypto.randomUUID();
		const versionId = crypto.randomUUID();
		const ref = storageKey(ctx.copropertyId, assetId, versionId);

		try {
			await getDocumentStorage().put(ref, input.bytes);
			const [asset] = await tx
				.insert(documentAssets)
				.values({
					id: assetId,
					copropertyId: ctx.copropertyId,
					countryCode,
					folderId,
					title: input.title,
					status: "draft",
					createdBy: ctx.userId,
					idempotencyKey: input.idempotencyKey,
					requestHash: hash,
				})
				.onConflictDoNothing()
				.returning();
			if (!asset) {
				// A concurrent request with the same Idempotency-Key won the insert: replay it when the body matches.
				await getDocumentStorage()
					.remove(ref)
					.catch(() => undefined);
				const [prior] = await tx
					.select()
					.from(documentAssets)
					.where(
						and(
							eq(documentAssets.copropertyId, ctx.copropertyId),
							eq(documentAssets.idempotencyKey, input.idempotencyKey ?? ""),
						),
					)
					.limit(1);
				if (!prior || prior.requestHash !== hash)
					throw new IdempotencyConflictError();
				const priorRow = await loadAsset(tx, ctx, prior.id);
				if (!priorRow) throw new IdempotencyConflictError();
				const priorVersion = await loadVersion(
					tx,
					ctx,
					priorRow.asset.currentVersionId,
				);
				return {
					value: assetView(
						priorRow.asset,
						priorRow.category as DocumentCategory,
						priorVersion,
					),
					replayed: true,
				};
			}
			const [version] = await tx
				.insert(documentVersions)
				.values({
					id: versionId,
					copropertyId: ctx.copropertyId,
					countryCode,
					assetId,
					versionNo: 1,
					storageRef: ref,
					sha256: serverSha,
					sizeBytes: input.bytes.byteLength,
					mimeType: input.mimeType,
					fileName: input.fileName,
					createdBy: ctx.userId,
					idempotencyKey: null,
					requestHash: hash,
				})
				.returning();
			const [updated] = await tx
				.update(documentAssets)
				.set({ currentVersionId: versionId, updatedAt: sql`now()` })
				.where(eq(documentAssets.id, assetId))
				.returning();
			await emit(tx, ctx, countryCode, assetId, "document.version.created.v1", {
				version_id: versionId,
				version_no: 1,
			});
			return {
				value: assetView(updated ?? asset, input.category, version!),
				replayed: false,
			};
		} catch (err) {
			await getDocumentStorage()
				.remove(ref)
				.catch(() => undefined);
			if (isUniqueViolation(err) && input.idempotencyKey)
				throw new IdempotencyConflictError();
			throw err;
		}
	});
}

async function ensureFolder(
	tx: DbTx,
	ctx: TenantContext,
	countryCode: string,
	category: DocumentCategory,
): Promise<string> {
	const name = FOLDER_NAMES[category];
	const find = async () => {
		const [f] = await tx
			.select({ id: documentFolders.id })
			.from(documentFolders)
			.where(
				and(
					eq(documentFolders.copropertyId, ctx.copropertyId),
					eq(documentFolders.category, category),
					eq(documentFolders.name, name),
				),
			)
			.limit(1);
		return f?.id ?? null;
	};
	const existing = await find();
	if (existing) return existing;
	await tx
		.insert(documentFolders)
		.values({ copropertyId: ctx.copropertyId, countryCode, category, name })
		.onConflictDoNothing();
	const created = await find();
	if (!created) throw new Error("document folder not created");
	return created;
}

export async function addVersion(
	ctx: TenantContext,
	assetId: string,
	input: UploadInput,
): Promise<WriteResult<VersionView>> {
	return withTenantContext(ctx, async (tx) => {
		const serverSha = sha256Hex(input.bytes);
		if (serverSha !== input.clientSha256) throw new HashMismatchError();
		const row = await readableAsset(tx, ctx, assetId, { forUpdate: true });
		const hash = requestFingerprint(
			"version",
			assetId,
			serverSha,
			input.mimeType,
		);

		if (input.idempotencyKey) {
			const [prior] = await tx
				.select()
				.from(documentVersions)
				.where(
					and(
						eq(documentVersions.copropertyId, ctx.copropertyId),
						eq(documentVersions.idempotencyKey, input.idempotencyKey),
					),
				)
				.limit(1);
			if (prior) {
				if (prior.requestHash !== hash) throw new IdempotencyConflictError();
				return { value: versionView(prior), replayed: true };
			}
		}

		const target = nextStatus(
			row.asset.status as DocumentStatus,
			"new_version",
		);
		if (!target) throw new InvalidTransitionError(row.asset.status);

		const [{ n } = { n: 0 }] = await tx
			.select({
				n: sql<number>`coalesce(max(${documentVersions.versionNo}), 0)::int`,
			})
			.from(documentVersions)
			.where(eq(documentVersions.assetId, assetId));
		const versionId = crypto.randomUUID();
		const ref = storageKey(ctx.copropertyId, assetId, versionId);
		try {
			await getDocumentStorage().put(ref, input.bytes);
			const [version] = await tx
				.insert(documentVersions)
				.values({
					id: versionId,
					copropertyId: ctx.copropertyId,
					countryCode: row.asset.countryCode,
					assetId,
					versionNo: n + 1,
					storageRef: ref,
					sha256: serverSha,
					sizeBytes: input.bytes.byteLength,
					mimeType: input.mimeType,
					fileName: input.fileName,
					createdBy: ctx.userId,
					idempotencyKey: input.idempotencyKey,
					requestHash: hash,
				})
				.onConflictDoNothing()
				.returning();
			if (!version) {
				await getDocumentStorage()
					.remove(ref)
					.catch(() => undefined);
				const [prior] = await tx
					.select()
					.from(documentVersions)
					.where(
						and(
							eq(documentVersions.copropertyId, ctx.copropertyId),
							eq(documentVersions.idempotencyKey, input.idempotencyKey ?? ""),
						),
					)
					.limit(1);
				if (!prior || prior.requestHash !== hash)
					throw new IdempotencyConflictError();
				return { value: versionView(prior), replayed: true };
			}
			// A new version re-opens the asset: any earlier approval no longer covers the bytes (RN-7).
			await tx
				.update(documentAssets)
				.set({
					currentVersionId: versionId,
					status: target,
					approvalId: null,
					updatedAt: sql`now()`,
				})
				.where(eq(documentAssets.id, assetId));
			await emit(
				tx,
				ctx,
				row.asset.countryCode,
				assetId,
				"document.version.created.v1",
				{ version_id: versionId, version_no: n + 1 },
			);
			return { value: versionView(version), replayed: false };
		} catch (err) {
			await getDocumentStorage()
				.remove(ref)
				.catch(() => undefined);
			if (isUniqueViolation(err) && input.idempotencyKey)
				throw new IdempotencyConflictError();
			throw err;
		}
	});
}

// ---- writes: state machine ---------------------------------------------------------------------------------------------------

async function transition(
	ctx: TenantContext,
	assetId: string,
	action: Exclude<DocumentAction, "new_version">,
	extra?: (
		tx: DbTx,
		row: NonNullable<Awaited<ReturnType<typeof loadAsset>>>,
	) => Promise<Partial<typeof documentAssets.$inferInsert>>,
): Promise<AssetView> {
	return withTenantContext(ctx, async (tx) => {
		const row = await readableAsset(tx, ctx, assetId, { forUpdate: true });
		const target = nextStatus(row.asset.status as DocumentStatus, action);
		if (!target)
			throw new InvalidTransitionError(`${row.asset.status} -> ${action}`);
		const patch = extra ? await extra(tx, row) : {};
		const [updated] = await tx
			.update(documentAssets)
			.set({ ...patch, status: target, updatedAt: sql`now()` })
			.where(eq(documentAssets.id, assetId))
			.returning();
		const version = await loadVersion(tx, ctx, updated!.currentVersionId);
		return assetView(updated!, row.category as DocumentCategory, version);
	});
}

export function submitForReview(
	ctx: TenantContext,
	assetId: string,
): Promise<AssetView> {
	return transition(ctx, assetId, "submit_review");
}

export function returnToDraft(
	ctx: TenantContext,
	assetId: string,
): Promise<AssetView> {
	return transition(ctx, assetId, "return_draft");
}

/**
 * Approve through M36 (RN-7): the approval row must exist in this coproperty, belong to M36, be `approved` (the quorum
 * was reached by votes) and back no other asset. The document never takes `approved` from an edit.
 */
export function approveAsset(
	ctx: TenantContext,
	assetId: string,
	approvalId: string,
): Promise<AssetView> {
	return transition(ctx, assetId, "approve", async (tx, row) => {
		const [a] = await tx
			.select({
				status: approval.status,
				moduleRef: approval.moduleRef,
				createdAt: approval.createdAt,
			})
			.from(approval)
			.where(
				and(
					eq(approval.copropertyId, ctx.copropertyId),
					eq(approval.id, approvalId),
				),
			)
			.limit(1);
		if (!a || a.moduleRef !== "M36" || a.status !== "approved")
			throw new QuorumNotMetError();
		// The approval row carries no document reference (M36 is owned by F4), so it is bound at first use: it must have been
		// opened after the current version existed (an older approval cannot cover newer bytes) and it is consumed once, for
		// good, by one version (document_approval_use unique key). Review finding RN-7.
		const version = await loadVersion(tx, ctx, row.asset.currentVersionId);
		if (!version || a.createdAt < version.createdAt)
			throw new QuorumNotMetError();
		const used = await tx
			.insert(documentApprovalUses)
			.values({
				copropertyId: ctx.copropertyId,
				approvalId,
				assetId,
				versionId: version.id,
			})
			.onConflictDoNothing()
			.returning({ id: documentApprovalUses.id });
		if (used.length === 0) throw new QuorumNotMetError();
		// M36 RN-13 single-use consumption, in this same transaction: the generic record proves the
		// approval was spent by this act, so another act cannot spend it even if its own guard is bypassed.
		try {
			await approvalConsumptionStore.consumeApproval(tx, {
				approvalId,
				copropertyId: ctx.copropertyId,
				subjectType: "document_asset",
				subjectId: assetId,
			});
		} catch (err) {
			// The API answers quorum_not_met for an approval that is not consumable by this act.
			if (err instanceof DomainError) throw new QuorumNotMetError();
			throw err;
		}
		return { approvalId };
	});
}

export async function publishAsset(
	ctx: TenantContext,
	assetId: string,
	versionId: string,
): Promise<{
	id: string;
	assetId: string;
	versionId: string;
	publishedAt: string;
}> {
	return withTenantContext(ctx, async (tx) => {
		const row = await readableAsset(tx, ctx, assetId, { forUpdate: true });
		const target = nextStatus(row.asset.status as DocumentStatus, "publish");
		// LEG and FIN are internal: the residents' audience never reads them (§3).
		if (!(RESIDENT_CATEGORIES as readonly string[]).includes(row.category))
			throw new CategoryNotPublishableError(row.category);
		// Only the current approved version is published: the approval covers exactly these bytes (RN-7).
		if (!target || row.asset.currentVersionId !== versionId)
			throw new InvalidTransitionError(row.asset.status);
		// Retire the previous publication of this asset and mark its version superseded (D-11: version-level).
		const retired = await tx
			.update(documentPublications)
			.set({ retiredAt: sql`now()` })
			.where(
				and(
					eq(documentPublications.assetId, assetId),
					isNull(documentPublications.retiredAt),
				),
			)
			.returning({ versionId: documentPublications.versionId });
		for (const r of retired) {
			await tx
				.update(documentVersions)
				.set({ supersededAt: sql`now()` })
				.where(eq(documentVersions.id, r.versionId));
		}
		const [pub] = await tx
			.insert(documentPublications)
			.values({
				copropertyId: ctx.copropertyId,
				countryCode: row.asset.countryCode,
				assetId,
				versionId,
				publishedBy: ctx.userId,
			})
			.returning();
		await tx
			.update(documentAssets)
			.set({ status: target, updatedAt: sql`now()` })
			.where(eq(documentAssets.id, assetId));
		await emit(
			tx,
			ctx,
			row.asset.countryCode,
			assetId,
			"document.asset.published.v1",
			{ version_id: versionId, publication_id: pub!.id },
		);
		return {
			id: pub!.id,
			assetId,
			versionId,
			publishedAt: pub!.publishedAt.toISOString(),
		};
	});
}

export async function archiveAsset(
	ctx: TenantContext,
	assetId: string,
): Promise<AssetView> {
	return withTenantContext(ctx, async (tx) => {
		const row = await readableAsset(tx, ctx, assetId, { forUpdate: true });
		const target = nextStatus(row.asset.status as DocumentStatus, "archive");
		if (!target) throw new InvalidTransitionError(row.asset.status);
		await tx
			.update(documentPublications)
			.set({ retiredAt: sql`now()` })
			.where(
				and(
					eq(documentPublications.assetId, assetId),
					isNull(documentPublications.retiredAt),
				),
			);
		const [updated] = await tx
			.update(documentAssets)
			.set({ status: target, updatedAt: sql`now()` })
			.where(eq(documentAssets.id, assetId))
			.returning();
		await emit(
			tx,
			ctx,
			row.asset.countryCode,
			assetId,
			"document.asset.archived.v1",
			{},
		);
		const version = await loadVersion(tx, ctx, updated!.currentVersionId);
		return assetView(updated!, row.category as DocumentCategory, version);
	});
}

/** RN-3: soft delete. The asset leaves every list; versions, bytes and logs stay until a reviewed purge job (RN-9). */
export async function softDeleteAsset(
	ctx: TenantContext,
	assetId: string,
): Promise<void> {
	await withTenantContext(ctx, async (tx) => {
		await readableAsset(tx, ctx, assetId, { forUpdate: true });
		await tx
			.update(documentAssets)
			.set({ deletedAt: sql`now()`, updatedAt: sql`now()` })
			.where(eq(documentAssets.id, assetId));
	});
}

// ---- download and access log (RN-11) ------------------------------------------------------------------------------------------

export type DownloadGrant = {
	url: string;
	expiresAt: string;
	versionId: string;
	sha256: string;
	mimeType: string;
};

/**
 * Issues a short-lived signed URL for the current version and writes the access-log row in the same transaction.
 * If the log insert fails the request fails and no URL leaves (T-9).
 */
export async function grantDownload(
	ctx: TenantContext,
	assetId: string,
): Promise<DownloadGrant> {
	return withTenantContext(ctx, async (tx) => {
		const row = await readableAsset(tx, ctx, assetId);
		// A resident downloads the published version, which is the current one only until a newer draft appears.
		const version = isResident(ctx.roles)
			? await publishedVersion(tx, ctx, assetId)
			: await loadVersion(tx, ctx, row.asset.currentVersionId);
		if (!version) throw new DocumentNotFoundError(assetId);
		await tx.insert(documentAccessLog).values({
			copropertyId: ctx.copropertyId,
			countryCode: row.asset.countryCode,
			assetId,
			versionId: version.id,
			actorUserId: ctx.userId,
			action: "download",
		});
		// Single-use grant bound to this asset and this version (CEO decision 2026-12-10). The row is consumed by the file route.
		const expiresAtMs = Date.now() + DOWNLOAD_URL_TTL_SECONDS * 1000;
		const expires = Math.floor(expiresAtMs / 1000);
		const [grant] = await tx
			.insert(documentDownloadGrants)
			.values({
				copropertyId: ctx.copropertyId,
				assetId,
				versionId: version.id,
				actorUserId: ctx.userId,
				expiresAt: new Date(expires * 1000),
			})
			.returning({ id: documentDownloadGrants.id });
		const binding: GrantBinding = {
			grantId: grant!.id,
			copropertyId: ctx.copropertyId,
			assetId,
			versionId: version.id,
			actorUserId: ctx.userId,
		};
		const signature = signGrant(binding, expires);
		return {
			url: `/v1/documents/files/${ctx.copropertyId}/${grant!.id}?expires=${expires}&sig=${signature}&asset=${assetId}&version=${version.id}&actor=${encodeURIComponent(ctx.userId)}`,
			expiresAt: new Date(expires * 1000).toISOString(),
			versionId: version.id,
			sha256: version.sha256,
			mimeType: version.mimeType,
		};
	});
}

/**
 * Redeems a download grant: verifies the HMAC over every binding, then consumes the row atomically (a second use finds
 * no unconsumed row) and returns the bytes. Runs as the grant's actor so RLS and the append-only log stay in force.
 */
export async function redeemDownloadGrant(
	binding: GrantBinding,
	expires: number,
	signature: string,
): Promise<{ bytes: Uint8Array } | null> {
	if (!verifyGrant(binding, expires, signature)) return null;
	const ctx = {
		userId: binding.actorUserId,
		copropertyId: binding.copropertyId,
		managementCompanyId: "",
		roles: [] as TenantContext["roles"],
	};
	return withTenantContext(ctx, async (tx) => {
		const consumed = await tx
			.update(documentDownloadGrants)
			.set({ consumedAt: sql`now()` })
			.where(
				and(
					eq(documentDownloadGrants.id, binding.grantId),
					eq(documentDownloadGrants.copropertyId, binding.copropertyId),
					eq(documentDownloadGrants.assetId, binding.assetId),
					eq(documentDownloadGrants.versionId, binding.versionId),
					eq(documentDownloadGrants.actorUserId, binding.actorUserId),
					isNull(documentDownloadGrants.consumedAt),
					sql`${documentDownloadGrants.expiresAt} > now()`,
				),
			)
			.returning({ id: documentDownloadGrants.id });
		if (consumed.length === 0) return null;
		const version = await loadVersion(tx, ctx, binding.versionId);
		if (!version || version.assetId !== binding.assetId) return null;
		const bytes = await getDocumentStorage().get(version.storageRef);
		return bytes ? { bytes } : null;
	});
}

async function publishedVersion(tx: DbTx, ctx: TenantContext, assetId: string) {
	const [pub] = await tx
		.select({ versionId: documentPublications.versionId })
		.from(documentPublications)
		.where(
			and(
				eq(documentPublications.copropertyId, ctx.copropertyId),
				eq(documentPublications.assetId, assetId),
				isNull(documentPublications.retiredAt),
			),
		)
		.orderBy(desc(documentPublications.publishedAt))
		.limit(1);
	return pub ? loadVersion(tx, ctx, pub.versionId) : null;
}

export type AccessLogEntry = {
	id: string;
	assetId: string;
	versionId: string | null;
	actorUserId: string;
	action: string;
	createdAt: string;
};

export async function listAccessLog(
	ctx: TenantContext,
	assetId: string,
	opts: { limit: number; offset: number },
): Promise<{ items: AccessLogEntry[]; total: number }> {
	return withTenantContext(ctx, async (tx) => {
		await readableAsset(tx, ctx, assetId);
		const [{ n } = { n: 0 }] = await tx
			.select({ n: sql<number>`count(*)::int` })
			.from(documentAccessLog)
			.where(
				and(
					eq(documentAccessLog.copropertyId, ctx.copropertyId),
					eq(documentAccessLog.assetId, assetId),
				),
			);
		const rows = await tx
			.select()
			.from(documentAccessLog)
			.where(
				and(
					eq(documentAccessLog.copropertyId, ctx.copropertyId),
					eq(documentAccessLog.assetId, assetId),
				),
			)
			.orderBy(desc(documentAccessLog.createdAt), desc(documentAccessLog.id))
			.limit(opts.limit)
			.offset(opts.offset);
		return {
			items: rows.map((r) => ({
				id: r.id,
				assetId: r.assetId,
				versionId: r.versionId,
				actorUserId: r.actorUserId,
				action: r.action,
				createdAt: r.createdAt.toISOString(),
			})),
			total: n,
		};
	});
}
